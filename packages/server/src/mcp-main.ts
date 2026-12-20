import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {createLiuiMcpServer} from "./mcp.js";
const server=createLiuiMcpServer(process.env.LIUI_API_URL??"http://127.0.0.1:4317");
const transport=new StdioServerTransport();
await server.connect(transport);
