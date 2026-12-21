import "dotenv/config";
import "./firebase.js";
import { createApp } from "./app.js";

const port = process.env.PORT || 3000;

createApp().listen(port, () => {
  console.log(`Server jalan di http://localhost:${port}`);
});
