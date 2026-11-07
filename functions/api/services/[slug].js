import {error} from "../../_lib/http.js";
import {serviceDto,serviceBySlug} from "../../_lib/services.js";
export async function onRequestGet({env,params}){try{const row=await serviceBySlug(env.EVENT_SERVICES_DB,String(params.slug||""));if(!row||row.status!=="published")return error("Service not found",404,"not_found");return Response.json({service:await serviceDto(env.EVENT_SERVICES_DB,row)},{headers:{"Cache-Control":"no-store"}})}catch{return error("Could not retrieve service",500,"database_error")}}
