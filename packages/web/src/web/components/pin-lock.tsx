import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, Lock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUnlock, useVerifyToken } from "../queries/auth";

const STORAGE_KEY = "claras-space.unlock-token";
const PIN_LENGTH = 4;

export function lockApp() {
  localStorage.removeItem(STORAGE_KEY);
  window.location.reload();
}

/** PIN gate — the app only renders once the right PIN was accepted by the API. */
export function PinLock({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<"checking" | "locked" | "open">("checking");
  const verify = useVerifyToken();
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      setStatus("locked");
      return;
    }
    verify
      .mutateAsync({ token: stored })
      .then((result) => {
        if (result.valid) {
          setStatus("open");
        } else {
          localStorage.removeItem(STORAGE_KEY);
          setStatus("locked");
        }
      })
      .catch(() => setStatus("locked"));
  }, [verify]);

  if (status === "open") return <>{children}</>;

  return (
    <LockScreen
      checking={status === "checking"}
      onUnlocked={(token) => {
        localStorage.setItem(STORAGE_KEY, token);
        setStatus("open");
      }}
    />
  );
}

function LockScreen({
  checking,
  onUnlocked,
}: {
  checking: boolean;
  onUnlocked: (token: string) => void;
}) {
  const unlock = useUnlock();
  const [pin, setPin] = useState("");
  const pinRef = useRef("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!checking) inputRef.current?.focus();
  }, [checking]);

  const submit = (value: string) => {
    if (value.length !== PIN_LENGTH || unlock.isPending) return;
    unlock
      .mutateAsync({ pin: value })
      .then((result) => onUnlocked(result.token))
      .catch(() => {
        apply("");
        setError("Wrong PIN. Try again.");
        setShake(true);
        window.setTimeout(() => setShake(false), 450);
        inputRef.current?.focus();
      });
  };

  /** Single source of truth for the digits — a ref keeps fast keypad taps in order. */
  const apply = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, PIN_LENGTH);
    pinRef.current = digits;
    setPin(digits);
    setError(null);
    if (digits.length === PIN_LENGTH) submit(digits);
  };

  const press = (digit: string) => apply(pinRef.current + digit);
  const back = () => apply(pinRef.current.slice(0, -1));

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Sparkles className="size-6" />
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Clara&rsquo;s Space
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your PIN to open your space.
          </p>
        </div>

        <div
          className={cn(
            "relative mt-7 rounded-3xl border border-border bg-card p-5 card-soft",
            shake && "animate-shake",
          )}
        >
          <button
            type="button"
            onClick={() => inputRef.current?.focus()}
            className="flex w-full justify-center gap-3"
            aria-label="Enter PIN"
          >
            {Array.from({ length: PIN_LENGTH }).map((_, index) => (
              <span
                key={index}
                className={cn(
                  "grid h-14 w-12 place-items-center rounded-2xl border-2 bg-white text-2xl font-extrabold text-foreground transition-colors",
                  index === pin.length
                    ? "border-primary"
                    : "border-border",
                )}
              >
                {pin[index] ? "•" : ""}
              </span>
            ))}
          </button>

          <input
            ref={inputRef}
            value={pin}
            onChange={(e) => apply(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit(pin);
            }}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            aria-label="PIN"
            disabled={checking || unlock.isPending}
            className="pointer-events-none absolute top-0 left-0 size-0 opacity-0"
          />

          <div className="mt-4 grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((key) => (
              <Key key={key} label={key} onPress={() => press(key)} />
            ))}
            <Key
              label="Clear"
              small
              onPress={() => apply("")}
            />
            <Key label="0" onPress={() => press("0")} />
            <Key
              label="Back"
              small
              onPress={back}
            />
          </div>

          <div className="mt-4 flex min-h-6 items-center justify-center gap-2 text-sm font-semibold">
            {unlock.isPending || checking ? (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Checking…
              </span>
            ) : error ? (
              <span className="text-destructive">{error}</span>
            ) : (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Lock className="size-3.5" />
                Private space
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Key({
  label,
  onPress,
  small,
}: {
  label: string;
  onPress: () => void;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={cn(
        "rounded-2xl border border-border bg-white py-3 font-display font-extrabold text-foreground transition-colors hover:border-primary/50 hover:bg-primary-soft active:scale-95",
        small ? "text-xs font-bold text-muted-foreground" : "text-xl",
      )}
    >
      {label}
    </button>
  );
}
