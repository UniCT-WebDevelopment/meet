import { StreamType } from "@/pages/CallPage";
import "./index.css";
import {
  FullscreenIcon,
  MicIcon,
  MicOffIcon,
  MinimizeIcon,
  ScreenShareIcon,
  VideoIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";

interface IProps {
  isLocal: boolean;
  stream: MediaStream;
  username: string;
  type: StreamType;
}

function Cam(props: IProps) {
  const [isMuted, setIsMuted] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasToShowMuteButton = !props.isLocal && props.type == StreamType.WEBCAM;

  const toggleMuted = () => setIsMuted(!isMuted);
  const toggleFullscreen = () => setIsFullScreen(!isFullScreen);

  useEffect(() => {
    videoRef.current!.srcObject = props.stream;
  }, [props.stream]);

  return (
    <div className={`cam ${isFullScreen ? "fullscreen" : ""}`}>
      <div className="video-box">
        <Button
          className="size-10 fullscreen-button"
          size="icon"
          onClick={toggleFullscreen}
        >
          {isFullScreen ? <MinimizeIcon /> : <FullscreenIcon />}
        </Button>
        {props.type == StreamType.WEBCAM && (
          <div className="icon">
            <VideoIcon />
          </div>
        )}
        {props.type == StreamType.SCREEN && (
          <div className="icon">
            <ScreenShareIcon className="icon" />
          </div>
        )}
        {hasToShowMuteButton && (
          <Button
            className="size-10 mute-button"
            size="icon"
            onClick={toggleMuted}
          >
            {isMuted ? <MicOffIcon /> : <MicIcon />}
          </Button>
        )}
        <video ref={videoRef} muted={isMuted} autoPlay playsInline />
      </div>
      <p className="username">{props.username}</p>
    </div>
  );
}

export default Cam;
