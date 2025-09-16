import { cn, getAPIPath } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

export function SignInForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate();

  const signIn = async () => {
    const username = (document.getElementById(
      "username-input"
    ) as HTMLInputElement)!.value;
    const password = (document.getElementById(
      "password-input"
    ) as HTMLInputElement)!.value;

    const response = await fetch(getAPIPath("sign-in"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username,
        password,
      }),
    });

    switch (response.status) {
      case 404:
        toast("Wrong credentials! Please, try again.", { type: "error" });
        break;
      case 400:
        toast(
          "Please, insert the credentials correctly!\nUsername is mandatory;\nPassword is mandatory.",
          { type: "error" }
        );
        break;
      case 200:
        const { authToken } = await response.json();
        localStorage.setItem("authToken", authToken);
        navigate("/");
        break;
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Welcome back!</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-6">
            <div className="grid gap-3">
              <Label htmlFor="email">Username</Label>
              <Input id="username-input" required />
            </div>
            <div className="grid gap-3">
              <div className="flex items-center">
                <Label htmlFor="password">Password</Label>
              </div>
              <Input id="password-input" type="password" required />
            </div>
            <div className="flex flex-col gap-3">
              <Button className="w-full" onClick={signIn}>
                Sign In
              </Button>
            </div>
          </div>
          <div className="mt-4 text-center text-sm">
            Don't have an account?{" "}
            <a href="/sign-up" className="underline underline-offset-4">
              Sign up
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
