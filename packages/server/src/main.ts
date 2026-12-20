import {createLiuiServer} from "./index.js";
const host=process.env.LIUI_HOST??"127.0.0.1";
const port=Number(process.env.LIUI_PORT??4317);
const dataDir=process.env.LIUI_DATA_DIR??".liui";
const app=createLiuiServer({host,port,dataDir});
app.server.listen(app.port,app.host,()=>console.log(`LIUI API listening at http://${app.host}:${app.port}; persistent store: ${dataDir}`));
for(const signal of ["SIGINT","SIGTERM"] as const)process.on(signal,()=>app.close().finally(()=>process.exit(0)));
