import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  ScreenShareIcon,
  StopCircleIcon,
  VideoIcon,
  VideoOffIcon,
} from "lucide-react";
import SocketService from "@/lib/SocketService";
import { $userInfo, type UserInfo } from "@/lib/utils";
import Cam from "@/components/Cam";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import "./index.css";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface Connection {
  userInfo: UserInfo;
  webcamPeerConnection?: RTCPeerConnection;
  screenPeerConnection?: RTCPeerConnection;
  webcamRemoteStream?: MediaStream;
  screenRemoteStream?: MediaStream;
}

export enum StreamType {
  WEBCAM = "webcam",
  SCREEN = "screen",
}

type MediaDevice = {
  deviceId: string;
  label: string;
};

function useReRender() {
  const [, setTick] = useState(0);
  return () => setTick((tick) => tick + 1);
}

function CallPage() {
  const connections = useRef<{
    [userId: string]: Connection;
  }>({});
  let [messages, setMessages] = useState<
    { userInfo: UserInfo; content: string }[]
  >([]);

  const reRender = useReRender();
  const { callId } = useParams();
  const chatRef = useRef<HTMLDivElement>(null);
  const messageInput = useRef<HTMLInputElement>(null);
  const socket = SocketService.getInstance().getSocket();
  const webcamLocalStream = useRef<MediaStream>(new MediaStream());
  const screenLocalStream = useRef<MediaStream>(new MediaStream());
  const [isMicrophoneEnabled, setIsMicrophoneEnabled] = useState(false);
  const [isWebcamEnabled, setIsWebcamEnabled] = useState(false);
  const [isScreenSharingEnabled, setIsScreenSharingEnabled] = useState(false);
  const [hasJoined, setHasJoined] = useState(false);
  const [microphones, setMicrophones] = useState<MediaDevice[]>([]);
  const [selectedMicrophone, setSelectedMicrophone] = useState<string>("");

  const configuration = {
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  };

  async function createPeerConnection(
    type: StreamType,
    userInfo: UserInfo,
    localStream: MediaStream
  ): Promise<RTCPeerConnection> {
    const peerConnection = new RTCPeerConnection(configuration);

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("candidate", {
          callId,
          targetUserId: userInfo.id,
          candidate: event.candidate,
          type,
        });
      }
    };

    // Get remote stream from peer connection
    peerConnection.ontrack = (event) => {
      if (type == StreamType.WEBCAM) {
        connections.current[userInfo.id].webcamRemoteStream = event.streams[0];
      }
      if (type == StreamType.SCREEN) {
        connections.current[userInfo.id].screenRemoteStream = event.streams[0];
      }

      reRender();
    };

    // Set local stream in peer connection
    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);

      reRender();
    });

    return peerConnection;
  }

  const createOffer = async (
    type: StreamType,
    userInfo: UserInfo,
    peerConnection: RTCPeerConnection
  ) => {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    socket.emit("description", {
      callId,
      targetUserId: userInfo.id,
      type,
      description: peerConnection.localDescription,
    });

    return peerConnection;
  };

  const init = async () => {
    // Join the room
    socket.emit("join", callId);

    // When a peer join the room
    socket.on("peer-joined", async (userInfo: UserInfo) => {
      // Ignore the message of himself
      if (userInfo.id == $userInfo.id.value) return;

      // Add connection for the new joined user
      connections.current[userInfo.id] = { userInfo };

      // Init webcam peer connection
      {
        const webcamPeerConnection = await createPeerConnection(
          StreamType.WEBCAM,
          userInfo,
          webcamLocalStream.current
        );
        await createOffer(StreamType.WEBCAM, userInfo, webcamPeerConnection);
        connections.current[userInfo.id].webcamPeerConnection =
          webcamPeerConnection;
      }

      // Init screen peer connection
      {
        const screenPeerConnection = await createPeerConnection(
          StreamType.SCREEN,
          userInfo,
          screenLocalStream.current
        );
        await createOffer(StreamType.SCREEN, userInfo, screenPeerConnection);
        connections.current[userInfo.id].screenPeerConnection =
          screenPeerConnection;
      }

      reRender();
    });

    // When receives a description
    socket.on(
      "description",
      async (data: {
        userInfo: UserInfo;
        description: RTCSessionDescription;
        type: StreamType;
      }) => {
        // When a new user receives the description of another user X, it doesn't have the connection of the user X yet
        if (!connections.current[data.userInfo.id]) {
          connections.current[data.userInfo.id] = { userInfo: data.userInfo };
        }

        let peerConnection: RTCPeerConnection | undefined;

        if (data.type == StreamType.WEBCAM) {
          peerConnection =
            connections.current[data.userInfo.id].webcamPeerConnection;

          // Initialize webcam peer connection if it's not initialized yet
          // CASE: who answers - who has joined the call
          if (!peerConnection) {
            peerConnection = await createPeerConnection(
              data.type,
              data.userInfo,
              webcamLocalStream.current
            );

            connections.current[data.userInfo.id].webcamPeerConnection =
              peerConnection;
          }
        } else if (data.type == StreamType.SCREEN) {
          peerConnection =
            connections.current[data.userInfo.id].screenPeerConnection!;

          // Initialize screen peer connection if it's not initialized yet
          // CASE: who answers - who has joined the call
          if (!peerConnection) {
            peerConnection = await createPeerConnection(
              data.type,
              data.userInfo,
              screenLocalStream.current
            );

            connections.current[data.userInfo.id].screenPeerConnection =
              peerConnection;
          }
        } else return;

        // Who has joined the call, sets the offer as remote description;
        // while who was already in the call sets the answer as remote description
        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(data.description)
        );

        // When the user is new to the call, it receives an offer by every user in the call, and it must give an answer to everyone
        if (data.description.type === "offer") {
          const answer = await peerConnection.createAnswer();
          await peerConnection.setLocalDescription(answer);
          socket.emit("description", {
            callId,
            targetUserId: data.userInfo.id,
            description: peerConnection.localDescription,
            type: data.type,
          });
        }

        // Update peer connections
        if (data.type == StreamType.WEBCAM) {
          connections.current[data.userInfo.id].webcamPeerConnection =
            peerConnection;
        } else if (data.type == StreamType.SCREEN) {
          connections.current[data.userInfo.id].screenPeerConnection =
            peerConnection;
        }

        reRender();
      }
    );

    // When receives a candidate
    socket.on(
      "candidate",
      async (data: {
        userInfo: UserInfo;
        candidate: RTCIceCandidate;
        type: StreamType;
      }) => {
        try {
          if (data.type == StreamType.WEBCAM) {
            await connections.current[
              data.userInfo.id
            ].webcamPeerConnection!.addIceCandidate(
              new RTCIceCandidate(data.candidate)
            );
          } else if (data.type == StreamType.SCREEN) {
            await connections.current[
              data.userInfo.id
            ].screenPeerConnection!.addIceCandidate(
              new RTCIceCandidate(data.candidate)
            );
          } else return;

          reRender();
        } catch (e) {
          console.error("ICE candidate error", e);
        }
      }
    );

    // When a peer left the room
    socket.on("peer-left", (data: { userInfo: UserInfo }) => {
      const id = data.userInfo.id;

      // Close the WebRTC connection
      if (connections.current[id]) {
        connections.current[id].webcamPeerConnection?.close();
        connections.current[id].screenPeerConnection?.close();
      }

      delete connections.current[id];

      reRender();
    });

    // When receives a message
    socket.on("message", (message: { userInfo: UserInfo; content: string }) => {
      setMessages((prev) => [...prev, message]);
    });
  };

  const sendMessage = () => {
    const content = messageInput.current!.value;

    if (!content) {
      return;
    }

    socket.emit("message", {
      callId,
      content,
    });

    messageInput.current!.value = "";
  };

  const toggleWebcam = () => {
    setWebcamAndMicrophone(!isWebcamEnabled, isMicrophoneEnabled);
  };

  const toggleMicrophone = () => {
    setWebcamAndMicrophone(isWebcamEnabled, !isMicrophoneEnabled);
  };

  const setWebcamAndMicrophone = async (
    isWebcamEnabled: boolean,
    isMicrophoneEnabled: boolean
  ) => {
    setIsWebcamEnabled(isWebcamEnabled);
    setIsMicrophoneEnabled(isMicrophoneEnabled);

    // Stop the previous stream
    webcamLocalStream.current.getTracks().forEach((track) => track.stop());

    if (isWebcamEnabled || isMicrophoneEnabled) {
      // Get webcam stream
      webcamLocalStream.current = await navigator.mediaDevices.getUserMedia({
        video: isWebcamEnabled,
        audio: isMicrophoneEnabled
          ? {
              deviceId: selectedMicrophone,
            }
          : false,
      });
    } else {
      webcamLocalStream.current = new MediaStream();
    }

    for (const [userId, connection] of Object.entries(connections.current)) {
      // Remove old tracks
      const senders =
        connections.current[userId].webcamPeerConnection!.getSenders();

      senders.forEach((sender) => {
        if (sender.track) {
          connections.current[userId].webcamPeerConnection!.removeTrack(sender);
        }
      });

      // Add new tracks
      webcamLocalStream.current.getTracks().forEach((track) => {
        connections.current[userId].webcamPeerConnection!.addTrack(
          track,
          webcamLocalStream.current
        );
      });

      // Start the re-negotiation
      await createOffer(
        StreamType.WEBCAM,
        connection.userInfo,
        connections.current[userId].webcamPeerConnection!
      );
    }

    reRender();
  };

  const toggleScreenSharing = () => {
    setScreenSharing(!isScreenSharingEnabled);
  };

  const setScreenSharing = async (isEnabled: boolean) => {
    // Stop the previous stream
    screenLocalStream.current.getTracks().forEach((track) => track.stop());

    if (isEnabled) {
      // Get screen stream
      screenLocalStream.current = await navigator.mediaDevices.getDisplayMedia({
        video: isEnabled,
        audio: false,
      });
    } else {
      screenLocalStream.current = new MediaStream();
    }

    setIsScreenSharingEnabled(isEnabled);

    for (const [userId, connection] of Object.entries(connections.current)) {
      // Remove old tracks
      const senders =
        connections.current[userId].screenPeerConnection!.getSenders();

      senders.forEach((sender) => {
        if (sender.track) {
          connections.current[userId].screenPeerConnection!.removeTrack(sender);
        }
      });

      // Add new tracks
      screenLocalStream.current.getTracks().forEach((track) => {
        connections.current[userId].screenPeerConnection!.addTrack(
          track,
          screenLocalStream.current
        );
      });

      // Start the re-negotiation
      await createOffer(
        StreamType.SCREEN,
        connection.userInfo,
        connections.current[userId].screenPeerConnection!
      );
    }

    reRender();
  };

  const toggleChat = () => {
    const isOpened = chatRef.current!.classList.contains("opened");

    if (isOpened) chatRef.current!.classList.remove("opened");
    else chatRef.current!.classList.add("opened");
  };

  const getUIMessages = () => {
    return messages.map(({ userInfo, content }, index) => {
      const isMine = userInfo.id == $userInfo.id.value;

      return (
        <div
          key={`message-${index}`}
          className={`message ${isMine ? "mine" : ""}`}
        >
          <p className="username">{userInfo.username}</p>
          <p className="content">{content}</p>
        </div>
      );
    });
  };

  const join = async () => {
    await init();
    setHasJoined(true);
  };

  const initMicrophoneList = () => {
    const loadMicrophones = async () => {
      try {
        // Prima chiediamo permessi altrimenti i label sono vuoti
        await navigator.mediaDevices.getUserMedia({ audio: true });

        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const mics = allDevices
          .filter((d) => d.kind === "audioinput")
          .map((d) => ({
            deviceId: d.deviceId,
            label: d.label || "Microphone without name",
          }));

        setMicrophones(mics);

        // Seleziona il primo microfono per default
        if (mics.length > 0 && !selectedMicrophone) {
          setSelectedMicrophone(mics[0].deviceId);
        }
      } catch (err) {
        console.error("Error in retrieve microphones:", err);
      }
    };

    loadMicrophones();

    // Aggiorna lista se colleghi/stacchi dispositivi
    navigator.mediaDevices.ondevicechange = loadMicrophones;
  };

  useEffect(() => {
    initMicrophoneList();

    return () => {
      socket.off("peer-joined");
      socket.off("description");
      socket.off("candidate");
      socket.off("peer-left");
      socket.off("message");

      socket.emit("leave");

      Object.values(connections).forEach((conn) => {
        conn.webcamPeerConnection?.close();
        conn.screenPeerConnection?.close();
      });
    };
  }, []);

  useEffect(() => {
    const container = document.querySelector(".messages-container");
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  return !hasJoined ? (
    <div className="page pre-call-page bg-background">
      <div className="content">
        <div className="cams-container">
          <Cam
            isLocal
            stream={webcamLocalStream.current}
            type={StreamType.WEBCAM}
            username={$userInfo.username.value}
          />
        </div>

        <Select
          value={selectedMicrophone}
          onValueChange={(value) => setSelectedMicrophone(value)}
        >
          <SelectTrigger className="max-w-[90vw]">
            <SelectValue placeholder="Select a microphone" />
          </SelectTrigger>
          <SelectContent
            position="popper"
            side="bottom"
            align="start"
            sideOffset={6}
            className="max-w-[90vw]"
          >
            {microphones.map((mic) => (
              <SelectItem key={mic.deviceId} value={mic.deviceId}>
                {mic.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="toolbar">
          <Button
            variant="outline"
            size="icon"
            className="size-10"
            onClick={toggleWebcam}
          >
            {isWebcamEnabled ? <VideoIcon /> : <VideoOffIcon />}
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-10"
            onClick={toggleMicrophone}
          >
            {isMicrophoneEnabled ? <MicIcon /> : <MicOffIcon />}
          </Button>
        </div>
        <Button size="lg" onClick={join}>
          Join
        </Button>
        <p style={{ color: "red", maxWidth: "500px" }}>
          ⚠️ <b>By default all the remote streams are muted.</b> This behaviour
          is necessary to avoid mobile issues, due to the browser security
          restrictions. Please, unmute each remote stream by using the special
          button inside the stream-box.
        </p>
      </div>
    </div>
  ) : (
    <div className="page call-page bg-background">
      <div>
        <div className="cams-container">
          <Cam
            isLocal
            stream={webcamLocalStream.current}
            type={StreamType.WEBCAM}
            username={$userInfo.username.value}
          />
          <Cam
            isLocal
            stream={screenLocalStream.current}
            type={StreamType.SCREEN}
            username={$userInfo.username.value}
          />
          {Object.entries(connections.current).map(([_, connection]) => {
            return (
              <>
                {true ? (
                  <Cam
                    isLocal={false}
                    stream={connection.webcamRemoteStream!}
                    username={connection.userInfo.username}
                    type={StreamType.WEBCAM}
                  />
                ) : (
                  <></>
                )}
                {true ? (
                  <Cam
                    isLocal={false}
                    stream={connection.screenRemoteStream!}
                    username={connection.userInfo.username}
                    type={StreamType.SCREEN}
                  />
                ) : (
                  <></>
                )}
              </>
            );
          })}
        </div>
        <div className="toolbar">
          <Button
            variant="outline"
            size="icon"
            className="size-10"
            onClick={toggleWebcam}
          >
            {isWebcamEnabled ? <VideoIcon /> : <VideoOffIcon />}
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-10"
            onClick={toggleMicrophone}
          >
            {isMicrophoneEnabled ? <MicIcon /> : <MicOffIcon />}
          </Button>
          {isScreenSharingEnabled ? (
            <Button
              variant="destructive"
              size="icon"
              className="size-10"
              onClick={toggleScreenSharing}
            >
              <StopCircleIcon />
            </Button>
          ) : (
            <Button
              variant="outline"
              size="icon"
              className="size-10"
              onClick={toggleScreenSharing}
            >
              <ScreenShareIcon />
            </Button>
          )}
          <Button
            variant="outline"
            size="icon"
            className="toggle-chat-button size-10"
            onClick={toggleChat}
          >
            <MessageSquareIcon />
          </Button>
        </div>
      </div>
      <div ref={chatRef} className="chat">
        <div className="messages-container">{getUIMessages()}</div>
        <div className="footer">
          <Input ref={messageInput} />
          <Button onClick={sendMessage}>Send</Button>
        </div>
      </div>
    </div>
  );
}

export default CallPage;
