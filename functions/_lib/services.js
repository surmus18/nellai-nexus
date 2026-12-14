import {uuid} from "./http.js";
export async function serviceById(db,id){return db.prepare("SELECT * FROM event_services WHERE id=?").bind(id).first()}
export async function serviceBySlug(db,slug){return db.prepare("SELECT * FROM event_services WHERE slug=?").bind(slug).first()}
export async function listServiceImages(db,serviceId,activeOnly=true){
 const where=activeOnly?"status='active'":"1=1";
 const [r,staticRows]=await Promise.all([
  db.prepare("SELECT id,service_id,content_type,byte_size,alt_text,sort_order,is_primary,status,version,deleted_at,purge_after,created_at FROM service_images WHERE service_id=? AND "+where+" ORDER BY sort_order,id").bind(serviceId).all(),
  db.prepare("SELECT id,service_id,source_kind,repository_path,source_url,alt_text,sort_order,is_primary,status,deleted_at,created_at FROM cms_service_media WHERE service_id=? AND "+where+" ORDER BY sort_order,id").bind(serviceId).all()
 ]);
 const uploaded=(r.results||[]).map(i=>({...i,source_kind:"r2",url:"/media/"+i.id+"?v="+i.version}));
 const original=(staticRows.results||[]).map(i=>({...i,url:i.source_kind==="repository"?"/"+i.repository_path:i.source_url}));
 return [...uploaded,...original].sort((a,b)=>a.sort_order-b.sort_order||String(a.id).localeCompare(String(b.id)));
}
export async function serviceDto(db,row,{includeImages=true,activeOnly=true}={}){
 const images=includeImages?await listServiceImages(db,row.id,activeOnly):[];
 const primary=images.find(i=>i.is_primary)||images.find(i=>i.status==="active")||null;
 const dto={id:row.id,slug:row.slug,name:row.name,description:row.description,status:row.status,sort_order:row.sort_order,featured_order:row.featured_order??null,fallback_image_path:row.fallback_image_path,created_at:row.created_at,updated_at:row.updated_at,images,primary_image_url:primary?.url||null,display_image_url:primary?.url||(row.fallback_image_path?"/"+row.fallback_image_path.replace(/^\//,""):"/assets/images/logo.jpg")};
 if(!activeOnly){dto.deleted_at=row.deleted_at;dto.purge_after=row.purge_after;dto.created_by=row.created_by;dto.updated_by=row.updated_by}
 return dto
}
export function auditStatement(db,admin,action,serviceId=null,imageId=null,details={}){return db.prepare("INSERT INTO admin_audit_log(id,admin_id,actor_email,action,service_id,image_id,details) VALUES(?,?,?,?,?,?,?)").bind(uuid(),admin.id,admin.email,action,serviceId,imageId,JSON.stringify(details))}
export async function getServiceOr404(db,id){return serviceById(db,id)}
