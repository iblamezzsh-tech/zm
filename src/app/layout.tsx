import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./styles.css";
import "./design-refinement.css";
import { RouteSignature } from "./signature-motion";
import SmoothScroll from "./smooth-scroll";
import SiteMotion from "./site-motion";
import FlowMotion from "./flow-motion";
import AdaptiveMotion from "./adaptive-motion";
import {desktopMotionBootstrap} from "./motion-quality-policy";
import ReturnToRecord from "./return-to-record";
import "./flow-motion.css";
import "./site-motion.css";
import "./motion-polish.css";
import "./art-direction.css";
import "./studio-v33.css";
import "./motion-choreography.css";
import "./editorial-motion.css";
import "./surface-colors.css";
import "./studio55.css";
import "./studio57.css";
import "./studio59.css";
import "./studio61.css";
import "./button-motion.css";
import "./cursor-system.css";
import MagneticNoiseCursor from "./magnetic-noise-cursor";
import "./interior-colors.css";
import "./page-atmosphere.css";
import "./typography-v73.css";
import "./mobile-system-v96.css";
import "./mobile-interiors-v104.css";
import "./motion-score-v105.css";
import "./mobile-qa-v106.css";
import "./mobile-performance-v106-3.css";
import "./adaptive-motion-v107.css";
import "./audit-v111.css";
import "./audit-v112.css";


export const metadata: Metadata = {
  title: "ZiyoMuhammad — Personal Portfolio",
  description:
    "Meet ZiyoMuhammad, a student and founder from Uzbekistan. Explore his projects, interests and academic aspirations.",
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html:desktopMotionBootstrap}} /></head>
      <body>
        <AdaptiveMotion />
        <ReturnToRecord />
        {children}
        <SmoothScroll />
        <SiteMotion />
        <FlowMotion />
        <RouteSignature />
        <MagneticNoiseCursor />
      </body>
    </html>
  );
}
