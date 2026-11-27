import { queryOptions } from "@tanstack/react-query";
import { getHome, getGroup, getCircles, getLedger } from "./groups.functions";
import { getMe } from "./profile.functions";
import { getOffer } from "./offers.functions";
import { getBlockedUsers, getGroupChat, getOfferChat } from "./chat.functions";
import { getTrade, getTrades } from "./trades.functions";

export const homeQuery = () => queryOptions({ queryKey: ["home"], queryFn: () => getHome() });
export const meQuery = () => queryOptions({ queryKey: ["me"], queryFn: () => getMe() });
export const groupQuery = (groupId: string) =>
  queryOptions({ queryKey: ["group", groupId], queryFn: () => getGroup({ data: { groupId } }) });
export const circlesQuery = (groupId: string) =>
  queryOptions({ queryKey: ["circles", groupId], queryFn: () => getCircles({ data: { groupId } }) });
export const ledgerQuery = (groupId: string) =>
  queryOptions({ queryKey: ["ledger", groupId], queryFn: () => getLedger({ data: { groupId } }) });
export const offerQuery = (offerId: string) =>
  queryOptions({ queryKey: ["offer", offerId], queryFn: () => getOffer({ data: { offerId } }) });
export const groupChatQuery = (groupId: string) =>
  queryOptions({ queryKey: ["group-chat", groupId], queryFn: () => getGroupChat({ data: { groupId } }), refetchInterval: 10_000 });
export const offerChatQuery = (offerId: string) =>
  queryOptions({ queryKey: ["offer-chat", offerId], queryFn: () => getOfferChat({ data: { offerId } }), refetchInterval: 10_000 });
export const blockedQuery = () => queryOptions({ queryKey: ["blocked-users"], queryFn: () => getBlockedUsers() });
export const tradesQuery = (groupId: string) =>
  queryOptions({ queryKey: ["trades", groupId], queryFn: () => getTrades({ data: { groupId } }) });
export const tradeQuery = (tradeId: string) =>
  queryOptions({ queryKey: ["trade", tradeId], queryFn: () => getTrade({ data: { tradeId } }) });
