import { render } from "solid-js/web";
import App from "./App";
import "@/assets/main.css";

const app = document.getElementById("app");
if (app) {
	render(() => <App />, app);
}

export default app;
