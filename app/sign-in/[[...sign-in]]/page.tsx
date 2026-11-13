import { SignIn } from "@/demo/clerk";

import { AuthShell } from "@/components/AuthShell";

export default function SignInPage(): React.JSX.Element {
  return (
    <AuthShell>
      <SignIn
        withSignUp={false}
        transferable={false}
        appearance={{
          elements: {
            footerAction: { display: "none" },
          },
        }}
      />
    </AuthShell>
  );
}
