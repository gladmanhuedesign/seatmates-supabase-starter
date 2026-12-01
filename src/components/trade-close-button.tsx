import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TradeCloseButton({ groupId }: { groupId: string }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (
    <Button variant="ghost" size="sm" onClick={() => {
      if (canGoBack) router.history.back();
      else void router.navigate({ to: "/g/$groupId/trades", params: { groupId }, replace: true });
    }}><X /> Close</Button>
  );
}