import type { Socket } from "socket.io-client";
import io from "socket.io-client";
import { signal } from "@preact/signals-react";
import { getServerURL } from "./utils";

class SocketService {
  static instance?: SocketService;
  private socket: typeof Socket;
  $isInitialized = signal(false);

  private constructor() {
    this.socket = io(getServerURL());

    this.socket.on("connect", () => {
      this.socket.emit("init", {
        authToken: localStorage.getItem("authToken"),
      });
    });

    this.socket.on("initialized", () => {
      this.$isInitialized.value = true;
    });
  }

  static getInstance(): SocketService {
    if (!this.instance) this.instance = new SocketService();

    return this.instance;
  }

  connect() {
    this.socket.connect();
  }

  getSocket() {
    return this.socket;
  }
}

export default SocketService;
