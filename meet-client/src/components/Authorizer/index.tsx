import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import SocketService from "@/lib/SocketService";
import { $userInfo, getUserInfo } from "@/lib/utils";

interface IProps {
  children: React.ReactElement;
}

function Authorizer({ children }: IProps) {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initSocket = async () => {
      const userInfo = await getUserInfo();

      if (!userInfo) {
        navigate("/sign-in");
        return;
      }

      $userInfo.id.value = userInfo.id;
      $userInfo.username.value = userInfo.username;

      SocketService.getInstance().connect();
    };

    SocketService.getInstance().$isInitialized.subscribe((isInitialized) => {
      if (!isInitialized) return;

      setIsLoading(false);
    });

    initSocket();
  }, []);

  return isLoading ? <div>Loading...</div> : children;
}

export default Authorizer;
