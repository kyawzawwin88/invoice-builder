"use client";

import { useRef, type ReactNode } from "react";
import { Button } from "./liqui/button";
import { Drawer, DrawerBody, DrawerClose, DrawerContent, DrawerTitle } from "./liqui/drawer";

export interface GlassDrawerProps {
  open: boolean;
  /** Called for Escape, the close button, a swipe and a click on the backdrop. */
  onClose: () => void;
  /** Visible title; it names the dialog. */
  title: string;
  children: ReactNode;
}

/** The default liqui Drawer from the right edge. Focus starts on the first field of its content. */
export function GlassDrawer({ open, onClose, title, children }: Readonly<GlassDrawerProps>) {
  const body = useRef<HTMLDivElement>(null);
  return (
    <Drawer open={open} onOpenChange={onClose} swipeDirection="right">
      <DrawerContent
        side="right"
        className="ib-drawer"
        initialFocus={() => body.current?.querySelector<HTMLElement>("input:not([type=hidden], [aria-hidden=true]), button") ?? true}
      >
        <div className="flex items-center justify-between gap-4 px-6 pt-6">
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerClose nativeButton={false} render={<Button size="sm" />}>
            Close
          </DrawerClose>
        </div>
        <DrawerBody>
          <div ref={body}>{children}</div>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
