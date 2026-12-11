import { queryOptions } from "@tanstack/react-query";
import { getGroupActivity } from "./activity.functions";
import { getHome, getGroups, getGroup, getCircles, getLedger, getAwayGames } from "./groups.functions";
import { getMe } from "./profile.functions";
import { getOffer, getOfferAudience } from "./offers.functions";
import { getBlockedUsers, getChatInbox, getChatMembers, getConversationChat, getGroupChat, getOfferChat } from "./chat.functions";
import { getTrade, getTrades } from "./trades.functions";
import { getNotifications } from "./notifications.functions";
import { getFriendHome, getFriendNotifications, getFriendOffer, getFriendThread, getFriendThreads, getHolderFriendHistory } from "./friends.functions";

export const homeQuery = () => queryOptions({ queryKey: ["home"], queryFn: () => getHome(), refetchInterval: 30_000 });
export const groupsQuery = () => queryOptions({ queryKey: ["groups"], queryFn: () => getGroups() });
export const meQuery = () => queryOptions({ queryKey: ["me"], queryFn: () => getMe() });
export const groupQuery = (groupId: string) =>
  queryOptions({ queryKey: ["group", groupId], queryFn: () => getGroup({ data: { groupId } }), staleTime: 30_000 });
export const awayGamesQuery = (groupId: string) =>
  queryOptions({ queryKey: ["away-games", groupId], queryFn: () => getAwayGames({ data: { groupId } }), staleTime: 6 * 3600 * 1000 });
export const circlesQuery = (groupId: string) =>
  queryOptions({ queryKey: ["circles", groupId], queryFn: () => getCircles({ data: { groupId } }) });
export const ledgerQuery = (groupId: string) =>
  queryOptions({ queryKey: ["ledger", groupId], queryFn: () => getLedger({ data: { groupId } }) });
export const offerQuery = (offerId: string) =>
  queryOptions({ queryKey: ["offer", offerId], queryFn: () => getOffer({ data: { offerId } }) });
export const offerAudienceQuery = (groupId: string, offerId?: string) =>
  queryOptions({
    queryKey: ["offer-audience", groupId, offerId ?? "new"],
    queryFn: () => getOfferAudience({ data: { groupId, ...(offerId ? { offerId } : {}) } }),
  });
export const groupChatQuery = (groupId: string) =>
  queryOptions({ queryKey: ["group-chat", groupId], queryFn: () => getGroupChat({ data: { groupId } }), refetchInterval: 30_000 });
export const offerChatQuery = (offerId: string) =>
  queryOptions({ queryKey: ["offer-chat", offerId], queryFn: () => getOfferChat({ data: { offerId } }), refetchInterval: 30_000 });
export const chatInboxQuery = () =>
  queryOptions({ queryKey: ["chat-inbox"], queryFn: () => getChatInbox(), refetchInterval: 30_000 });
export const chatThreadQuery = (conversationId: string) =>
  queryOptions({
    queryKey: ["chat-thread", conversationId],
    queryFn: () => getConversationChat({ data: { conversationId } }),
    refetchInterval: 30_000,
  });
export const chatMembersQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["chat-members", groupId],
    queryFn: () => getChatMembers({ data: { groupId } }),
  });
export const blockedQuery = () => queryOptions({ queryKey: ["blocked-users"], queryFn: () => getBlockedUsers() });
export const tradesQuery = (groupId: string) =>
  queryOptions({ queryKey: ["trades", groupId], queryFn: () => getTrades({ data: { groupId } }) });
export const tradeQuery = (tradeId: string) =>
  queryOptions({ queryKey: ["trade", tradeId], queryFn: () => getTrade({ data: { tradeId } }), refetchInterval: 5000 });
export const notificationsQuery = () =>
  queryOptions({ queryKey: ["notifications"], queryFn: () => getNotifications(), refetchInterval: 30_000 });
export const groupActivityQuery = (groupId: string) =>
  queryOptions({ queryKey: ["group-activity", groupId], queryFn: () => getGroupActivity({ data: { groupId } }), staleTime: 30_000 });
export const friendHomeQuery = () =>
  queryOptions({ queryKey: ["friend-home"], queryFn: () => getFriendHome(), refetchInterval: 30_000 });
export const friendOfferQuery = (offerId: string) =>
  queryOptions({ queryKey: ["friend-offer", offerId], queryFn: () => getFriendOffer({ data: { offerId } }) });
export const friendNotificationsQuery = () =>
  queryOptions({ queryKey: ["friend-notifications"], queryFn: () => getFriendNotifications({ data: {} }) });

export const friendThreadQuery = (offerId: string) => queryOptions({ queryKey: ["friend-thread", offerId], queryFn: () => getFriendThread({ data: { offerId } }), refetchInterval: 15_000 });
export const friendThreadsQuery = () => queryOptions({ queryKey: ["friend-threads"], queryFn: () => getFriendThreads(), refetchInterval: 15_000 });
export const holderFriendHistoryQuery = () => queryOptions({ queryKey: ["holder-friend-history"], queryFn: () => getHolderFriendHistory() });
