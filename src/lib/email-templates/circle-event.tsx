import { Html, Head, Preview, Body, Container, Heading, Text, Button } from "@react-email/components";
import type { TemplateEntry } from "./registry";
interface Props { title?: string; body?: string; link?: string; details?: string[] }
function CircleEvent({ title = "Your game update", body = "", link = "https://rowbird.app/friend", details = [] }: Props) {
  return <Html lang="en"><Head /><Preview>{title}</Preview><Body style={{ backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", color: "#121212" }}><Container style={{ padding: "28px", maxWidth: "520px" }}><Text style={{ fontWeight: 800 }}>ROWBIRD</Text><Heading>{title}</Heading><Text>{body}</Text>{details.map((d,i) => <Text key={i}>{d}</Text>)}<Button href={link} style={{ backgroundColor: "#33f5a0", color: "#121212", padding: "14px 22px", borderRadius: "10px", fontWeight: 700 }}>View your game</Button><Text style={{ fontSize: "12px", color: "#777777" }}>An update about a game or private conversation you're involved in.</Text></Container></Body></Html>;
}
export const template = { component: CircleEvent, subject: (data: Record<string, unknown>) => typeof data["title"] === "string" ? data["title"] : "Your Rowbird game update", displayName: "Circle Friends game update", previewData: { title: "Tickets sent", body: "Accept your tickets, then confirm they arrived." } } satisfies TemplateEntry;
