import type { MDXComponents } from "mdx/types";
import { AuctionDemo } from "@/components/demos/auction-demo";
import { DiskDemo } from "@/components/demos/disk-demo";
import { LiftDemo } from "@/components/demos/lift-demo";
import { ParserDemo } from "@/components/demos/parser-demo";
import { RouterDemo } from "@/components/demos/router-demo";
import { ThresholdDemo } from "@/components/demos/threshold-demo";

/** Text styling lives in globals.css under .prose. Only the demos need registering. */
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return { AuctionDemo, RouterDemo, LiftDemo, DiskDemo, ParserDemo, ThresholdDemo, ...components };
}
