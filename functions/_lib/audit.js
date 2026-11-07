import {uuid} from "./http.js";
export async function audit(env,admin,action,serviceId=null,imageId=null,details={}){await env.EVENT_SERVICES_DB.prepare("INSERT INTO admin_audit_log(id,admin_id,actor_email,action,service_id,image_id,details) VALUES(?,?,?,?,?,?,?)").bind(uuid(),admin.id,admin.email,action,serviceId,imageId,JSON.stringify(details)).run()}
