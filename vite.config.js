import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import mkcert from "vite-plugin-mkcert";



// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  console.log("MODE: ", mode);

  const isDev = process.env.NODE_ENV === "development";

  return {
    plugins: [react(), mkcert({ hosts: ["dev.qrfy.mobi"] })],
    server: {
      port: 8444,
      host: "dev.qrfy.mobi",
      hmr: {
        host: "dev.qrfy.mobi",
        protocol: "wss",
      },
      proxy: {
        "/api": {
          target: "https://dev.qrfy.mobi:3026",
          secure: !isDev,
        },
      },
      fs: {
        allow: ["."],
      },
    },
  };
});
