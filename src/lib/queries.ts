import { queryOptions } from "@tanstack/react-query";
import { getHome, getGroup, getCircles, getLedger } from "./groups.functions";
import { getMe } from "./profile.functions";
import { getOffer } from "./offers.functions";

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
