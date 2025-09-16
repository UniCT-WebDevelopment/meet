import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { $userInfo } from "@/lib/utils";
import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

function HomePage() {
  const navigate = useNavigate();
  const callIdRef = useRef<HTMLInputElement>(null);

  const joinCall = () => {
    const callId = callIdRef.current!.value;

    const regex = /^[a-zA-Z0-9]{5}$/;
    if (!regex.test(callId)) {
      toast("The call ID must be of 5 alphanumeric characters.", {
        type: "error",
      });
      return;
    }

    navigate(`/call/${callId}`);
  };

  return (
    <div className="page flex justify-center items-center">
      <div className="flex flex-col gap-4 items-center transform -translate-y-20">
        <h1 className="text-4xl font-bold tracking-tight">
          Hi, {$userInfo.username}!
        </h1>
        <div className="flex gap-2 items-center">
          <div className="flex w-full max-w-sm items-center gap-2">
            <div>
              <Input ref={callIdRef} placeholder="Call ID (e.g. 4ri2J)" />
            </div>

            <Button onClick={joinCall}>Join/Create a Call</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default HomePage;
