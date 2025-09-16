import express from "express";
import bcrypt from "bcrypt";
import Validator from "validatorjs";
import { v4 as uuid } from "uuid";
import * as fs from "fs";
import { Server } from "socket.io";
import { createServer } from "http";
require("dotenv").config();
import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import cors from "cors";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import path from "path";

import rules from "./validatorRules";

interface CustomRequest extends Request {
  userInfo?: string | JwtPayload | null;
}

const PORT = process.env.PORT;
const SECRET_TOKEN = process.env.SECRET_TOKEN;
const saltRounds = 10;
const CLIENT_BUILD_PATH = "client/dist";

if (SECRET_TOKEN == undefined || PORT == undefined) process.exit(1);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(`${CLIENT_BUILD_PATH}`));

export async function getDB() {
  const db = await open({
    filename: "./db.sqlite",
    driver: sqlite3.Database,
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    );
  `);

  return db;
}

const authorizer = (req: CustomRequest, res: Response, next: NextFunction) => {
  try {
    const authToken = req.headers.authorization!.split(" ")[1];

    const isVerified = jwt.verify(authToken, SECRET_TOKEN);
    if (!isVerified) throw "Invalid auth-token";

    const userInfo = jwt.decode(authToken);
    req.userInfo = userInfo;

    next();
  } catch (err) {
    res.status(400).json({ message: "Auth token is missing or invalid" });
  }
};

app.post("/api/sign-up", async (req: CustomRequest, res: Response) => {
  const validation = new Validator(req.body, rules.signUpRules);

  if (validation.passes()) {
    try {
      const db = await getDB();

      const { username, password } = validation.input;

      const existingUser = await db.get(
        "SELECT * FROM users WHERE username = ?",
        username
      );
      if (existingUser) {
        return res.status(409).json({});
      }

      const hashedPassword = await bcrypt.hash(password, saltRounds);

      await db.run(
        "INSERT INTO users (id, username, password) VALUES (?, ?, ?)",
        uuid(),
        username,
        hashedPassword
      );
    } catch (err) {
      console.log(err);
      res.status(500).json({});
      return;
    }

    res.status(201).json({});
    return;
  }

  res.status(400).json({
    data: {
      rules: validation.rules,
    },
  });
});

app.post("/api/sign-in", async (req: CustomRequest, res: Response) => {
  const validation = new Validator(req.body, rules.signInRules);

  if (validation.passes()) {
    try {
      const db = await getDB();

      const { username, password } = validation.input;

      const user = await db.get(
        "SELECT * FROM users WHERE username = ?",
        username
      );
      if (!user) {
        return res.status(404).json({});
      }

      const isPasswordCorrect = await bcrypt.compare(password, user.password);
      if (!isPasswordCorrect) {
        return res.status(404).json({});
      }

      const { password: _, ...jwtPayload } = user;
      const authToken = jwt.sign(jwtPayload, SECRET_TOKEN);

      return res.status(200).json({ authToken });
    } catch (err) {
      res.status(500).json({});
      return;
    }
  }

  res.status(400).json({
    data: {
      rules: validation.rules,
    },
  });
});

app.get("/api/me", authorizer, (req: CustomRequest, res: Response) => {
  res.json({ userInfo: req.userInfo });
});

// Fallback: for all the routes not found, return index.html
app.get("/*splat", (req, res) => {
  res.sendFile(path.join(__dirname, `../${CLIENT_BUILD_PATH}`, "index.html"));
});

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: "*",
  },
});

io.on("connection", (socket) => {
  socket.on("init", (data) => {
    try {
      const isVerified = jwt.verify(data.authToken, SECRET_TOKEN);
      if (!isVerified) throw "Invalid auth token";

      const userInfo = jwt.decode(data.authToken) as JwtPayload;
      socket.data.userInfo = userInfo;
      console.log(`${userInfo.username} is connected`);

      socket.emit("initialized", socket.data.userInfo);
    } catch (err) {
      socket.disconnect();
    }
  });

  socket.on("join", (callId) => {
    socket.join(callId);
    // Store for next
    socket.data.callId = callId;
    socket.to(callId).emit("peer-joined", socket.data.userInfo);
  });

  socket.on("description", ({ callId, targetUserId, description, type }) => {
    // Cerca tutti i socket nella stanza
    const room = io.sockets.adapter.rooms.get(callId);
    if (!room) return;

    // Trova il socket del destinatario
    for (const socketId of room) {
      const targetSocket = io.sockets.sockets.get(socketId);
      if (targetSocket && targetSocket.data.userInfo.id === targetUserId) {
        targetSocket.emit("description", {
          description,
          userInfo: socket.data.userInfo,
          type,
        });
        break;
      }
    }
  });

  socket.on("candidate", ({ callId, targetUserId, candidate, type }) => {
    // Get all sockets of the room
    const room = io.sockets.adapter.rooms.get(callId);
    if (!room) return;

    // Find the addressee socket
    for (const socketId of room) {
      const targetSocket = io.sockets.sockets.get(socketId);
      if (targetSocket && targetSocket.data.userInfo.id === targetUserId) {
        targetSocket.emit("candidate", {
          candidate,
          userInfo: socket.data.userInfo,
          type,
        });
        break;
      }
    }
  });

  socket.on("message", ({ callId, content }) => {
    io.in(callId).emit("message", { userInfo: socket.data.userInfo, content });
  });

  socket.on("leave", () => {
    if (socket.data.userInfo && socket.data.callId) {
      socket.to(socket.data.callId).emit("peer-left", {
        userInfo: socket.data.userInfo,
      });
    }
  });

  socket.on("disconnect", () => {
    if (socket.data.userInfo && socket.data.callId) {
      socket.to(socket.data.callId).emit("peer-left", {
        userInfo: socket.data.userInfo,
      });
    }
  });
});

server.listen(PORT, () => {
  console.log("Server listening to port", PORT);
});
