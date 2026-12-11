import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/app-shell";
import { friendHomeQuery } from "@/lib/queries";

/** On a member's Home: a link to offers they got as someone's circle contact, shown only when there are any. */
export function FriendOffersLink() {
  const { data } = useQuery(friendHomeQuery());
  const count = (data?.offers_for_you.length ?? 0) + (data?.your_games.length ?? 0);
  if (!count) return null;
  return (
    <Card className="mb-6 p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <p className="font-semibold">Offers from friends</p>
          <p className="text-sm text-muted-foreground">{count} game{count === 1 ? "" : "s"} from people outside your groups.</p>
        </div>
        <Link to="/friend" className="shrink-0 text-sm font-semibold text-primary hover:underline">View</Link>
      </div>
    </Card>
  );
}
