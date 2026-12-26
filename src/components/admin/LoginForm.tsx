"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { RiErrorWarningFill, RiEyeLine, RiEyeOffLine, RiLoginBoxLine } from "react-icons/ri";
import { login, type LoginState } from "@/app/admin/actions";
import type { LaptopParts, Stop } from "@/lib/laptop/config";
import { PrimaryButton } from "./PrimaryButton";
import { Field, TextInput } from "./fields";
import { useScene } from "./useScene";

const STOPS: Stop[] = [{ id: "login", kind: "process", label: "Sign in", color: "#ff5a4d" }];
const PARTS: LaptopParts = { skills: Array.from({ length: 10 }, () => "•"), steps: [], years: [] };

/** Sign-in form next to a laptop that types along, and shakes its head at a wrong password. */
export function LoginForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});
  const [visible, setVisible] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { state: sceneState, scene } = useScene(async (font) => {
    const { createLaptopPreview } = await import("@/lib/admin3d/laptop");
    return () =>
      createLaptopPreview({ canvas: canvas.current!, font, stops: STOPS, parts: PARTS, view: "locked", index: 0 });
  });

  useEffect(() => {
    if (state.error) scene.current?.refuse();
  }, [state, scene]);
  useEffect(() => {
    if (pending) scene.current?.ripple();
  }, [pending, scene]);

  function onType() {
    scene.current?.setView("awake");
    // Any key will do: the laptop must not give the password away.
    scene.current?.press(Math.floor(Math.random() * 10));
  }

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[1240px] items-center gap-6 px-5 py-8 lg:grid-cols-[380px_minmax(0,1fr)] lg:gap-10 lg:px-10">
      <div className="max-lg:order-2">
        <h1 className="text-[44px] font-bold leading-none tracking-[-0.015em] sm:text-[56px]">Workshop</h1>
        <p className="mt-3 text-[18px] text-muted">Sign in to edit the portfolio and see who visits it.</p>
        {configured ? (
          <form action={formAction} className="mt-8 flex flex-col gap-4">
            <Field label="Password">
              <span className="relative block">
                <TextInput
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  autoFocus
                  onInput={onType}
                  className="pr-12"
                  aria-invalid={Boolean(state.error)}
                  aria-describedby={state.error ? "login-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setVisible(!visible)}
                  aria-label={visible ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center text-faint hover:text-fg"
                >
                  {visible ? <RiEyeOffLine aria-hidden className="size-5" /> : <RiEyeLine aria-hidden className="size-5" />}
                </button>
              </span>
            </Field>
            {state.error && (
              <p id="login-error" role="alert" className="flex items-start gap-2 text-bad">
                <RiErrorWarningFill aria-hidden className="mt-0.5 size-5 shrink-0" />
                {state.error}
              </p>
            )}
            <PrimaryButton
              type="submit"
              pending={pending}
              icon={<RiLoginBoxLine aria-hidden className="size-4" />}
              className="min-h-[46px] self-start px-6"
            >
              Sign in
            </PrimaryButton>
          </form>
        ) : (
          <p className="mt-8 rounded-lg bg-tile px-4 py-3 text-soft">
            The admin panel is not set up yet. Set the ADMIN_PASSWORD and ADMIN_SESSION_SECRET (32 characters or more)
            environment variables and restart the server.
          </p>
        )}
      </div>
      <div className="scene h-[34dvh] min-h-[220px] lg:h-[min(720px,86dvh)]" data-state={sceneState}>
        <div aria-hidden className="halftone absolute inset-0 opacity-25 [mask-image:radial-gradient(closest-side,#000,transparent)]" />
        <canvas ref={canvas} aria-hidden />
      </div>
    </div>
  );
}
