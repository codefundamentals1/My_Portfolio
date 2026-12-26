import { useEffect, useRef, useState } from "react";
import DoodleCrewFooter, { type CrewMember } from "@/components/ui/doodle-crew-footer";
import { links } from "./links";

const socials = [
  { label: "Discord" },
  { label: "Instagram", href: links.instagram },
  { label: "GitHub", href: links.github },
  { label: "X / Twitter", href: links.twitter },
];

const crew: CrewMember[] = [
  { kind: "yeti", letter: 0, seat: "front", offset: -0.55, scale: 0.8, name: "Bruno", says: "Thanks for stopping by!" },
  { kind: "bird", letter: 2, seat: "top", name: "Pip", says: "Hi there!" },
  { kind: "ghost", letter: 7, seat: "behind", name: "Boo", says: "Boo! …sorry. Hi." },
  { kind: "cat", letter: 14, seat: "front", offset: .65, flip: true, name: "Patch", says: "Nice cursor." },
];

export const ContactSection = () => {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const reset = useRef<number>();
  useEffect(() => () => window.clearTimeout(reset.current), []);

  const copyEmail = async () => {
    window.clearTimeout(reset.current);
    try {
      await navigator.clipboard.writeText(links.email);
      setStatus("copied");
      reset.current = window.setTimeout(() => setStatus("idle"), 1800);
    } catch {
      setStatus("failed");
    }
  };

  return (
    <DoodleCrewFooter
      id="contact"
      className="z-10"
      wordmark="Love from Anish"
      brand="Anish Raja"
      blurb=""
      tagline=""
      columns={[]}
      legal={[]}
      socials={socials}
      crew={crew}
      doodles={["heart", "star", "sparkle", "plane"]}
      doodleCount={10}
      preset="night"
      fontFamily="Kanit, Geist, system-ui, sans-serif"
      height="min(36rem, 90svh)"
      copyright={`© ${new Date().getFullYear()} Anish Raja`}
      actions={[
        { id: "email", label: "Email me", href: `mailto:${links.email}`, icon: "plane", variant: "solid" },
        { id: "copy", label: status === "copied" ? "Copied!" : "Copy email", onClick: copyEmail, variant: "outline" },
      ]}
      actionStatus={status === "failed" ? `Copy this address: ${links.email}` : undefined}
    />
  );
};
