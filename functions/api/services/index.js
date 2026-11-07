import {json} from "../../_lib/http.js";
import {serviceDto} from "../../_lib/services.js";
export async function onRequestGet({env}){try{const rows=await env.EVENT_SERVICES_DB.prepare("SELECT * FROM event_services WHERE status='published' ORDER BY sort_order,name").all();const services=[];for(const row of rows.results||[])services.push(await serviceDto(env.EVENT_SERVICES_DB,row));return json({services})}catch{return json({error:{code:"database_error",message:"Could not retrieve services"}},500)}}
