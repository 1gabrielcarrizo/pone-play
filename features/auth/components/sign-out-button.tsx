"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOutHost } from "@/features/auth/services/auth-client";
import { Button } from "@/shared/components/ui/button";

export const SignOutButton = () => {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await signOutHost();
    router.push("/");
    router.refresh();
  };

  return (
    <Button
      variant="danger"
      size="sm"
      onClick={handleSignOut}
      disabled={isSigningOut}
      aria-label="Cerrar sesión"
    >
      <LogOut className="w-4 h-4" aria-hidden="true" />
      <span>{isSigningOut ? "Saliendo..." : "Salir"}</span>
    </Button>
  );
};
