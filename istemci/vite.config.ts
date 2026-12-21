export default {server:{proxy:{'/api':{target:'http://127.0.0.1:8000', rewrite:(url:string)=>url.slice(4)}}}}
