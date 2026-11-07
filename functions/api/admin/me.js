import {json} from "../../_lib/http.js";
export function onRequestGet({data}){return json({admin:{id:data.admin.id,email:data.admin.email,role:data.admin.role}})}
