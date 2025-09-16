import { cn, getAPIPath } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";

export function SignUpForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate();

  const signUp = async () => {
    const username = (document.getElementById(
      "username-input"
    ) as HTMLInputElement)!.value;
    const password = (document.getElementById(
      "password-input"
    ) as HTMLInputElement)!.value;

    const response = await fetch(getAPIPath("sign-up"), {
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
      case 500:
        toast("Sorry, something went wrong! Please, try later.", {
          type: "error",
        });
        break;
      case 409:
        toast("This user already exists!", {
          type: "error",
        });
        break;
      case 400:
        toast(
          "Please, insert the credentials correctly!\n\nUsername is mandatory;\nPassword is mandatory\nPrivilege must be between 1 and 9999\nCategory is mandatory.",
          {
            type: "error",
          }
        );
        break;
      case 201:
        toast("Account created successfully!", { type: "success" });
        navigate("/sign-in");
        break;
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Create an account!</CardTitle>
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
              <Button className="w-full" onClick={signUp}>
                Sign Up
              </Button>
            </div>
          </div>
          <div className="mt-4 text-center text-sm">
            Already have an account?{" "}
            <a href="/sign-in" className="underline underline-offset-4">
              Sign in
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
