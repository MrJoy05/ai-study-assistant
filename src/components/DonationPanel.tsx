"use client";

import { Heart, ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const amounts = [25, 50, 100];
const currencyCode = "MXN";
const paypalClientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
const paypalDonateUrl =
  process.env.NEXT_PUBLIC_PAYPAL_DONATE_URL ||
  "https://paypal.me/Alexanderalegri4";

type PayPalActions = {
  order: {
    create: (order: {
      purchase_units: Array<{
        description?: string;
        amount: {
          currency_code: string;
          value: string;
        };
      }>;
    }) => Promise<string>;
    capture: () => Promise<{
      id?: string;
      payer?: {
        name?: {
          given_name?: string;
        };
      };
    }>;
  };
};

type PayPalNamespace = {
  Buttons: (config: {
    style?: {
      layout?: "vertical" | "horizontal";
      color?: "gold" | "blue" | "silver" | "white" | "black";
      shape?: "rect" | "pill";
      label?: "paypal" | "checkout" | "buynow" | "pay" | "installment";
    };
    createOrder: (_data: unknown, actions: PayPalActions) => Promise<string>;
    onApprove: (_data: unknown, actions: PayPalActions) => Promise<void>;
    onError: (error: unknown) => void;
  }) => {
    render: (selector: string) => Promise<void>;
    close?: () => Promise<void>;
  };
};

declare global {
  interface Window {
    paypal?: PayPalNamespace;
  }
}

function loadPayPalSdk() {
  if (!paypalClientId) {
    return Promise.reject(new Error("Missing NEXT_PUBLIC_PAYPAL_CLIENT_ID"));
  }

  if (window.paypal) {
    return Promise.resolve();
  }

  const existingScript = document.querySelector<HTMLScriptElement>(
    "script[data-paypal-study-assistant='true']"
  );

  if (existingScript) {
    return new Promise<void>((resolve, reject) => {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener("error", () => reject(), { once: true });
    });
  }

  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.dataset.paypalStudyAssistant = "true";
    script.src = `https://www.paypal.com/sdk/js?client-id=${paypalClientId}&currency=${currencyCode}&intent=capture`;
    script.async = true;
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(), { once: true });
    document.body.appendChild(script);
  });
}

function buildDonationUrl(amount: number) {
  const cleanUrl = paypalDonateUrl.replace(/\/$/, "");

  if (cleanUrl.includes("paypal.me")) {
    return `${cleanUrl}/${amount}`;
  }

  const url = new URL(cleanUrl);
  url.searchParams.set("amount", String(amount));
  return url.toString();
}

export function DonationPanel({ onSupportClick }: { onSupportClick: () => void }) {
  const [amount, setAmount] = useState(50);
  const [status, setStatus] = useState("");
  const [isSdkReady, setIsSdkReady] = useState(false);
  const paypalButtonRef = useRef<ReturnType<PayPalNamespace["Buttons"]> | null>(
    null
  );
  const containerId = "paypal-donate-buttons";
  const safeAmount = Math.max(1, Number.isFinite(amount) ? amount : 1);
  const paypalUrl = buildDonationUrl(safeAmount);

  useEffect(() => {
    let isMounted = true;

    if (!paypalClientId) {
      setStatus("Agrega NEXT_PUBLIC_PAYPAL_CLIENT_ID para activar PayPal.");
      return;
    }

    loadPayPalSdk()
      .then(() => {
        if (isMounted) {
          setIsSdkReady(true);
        }
      })
      .catch(() => {
        if (isMounted) {
          setStatus("No se pudo cargar PayPal. Usa el enlace externo.");
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isSdkReady || !window.paypal) {
      return;
    }

    const container = document.getElementById(containerId);
    if (!container) {
      return;
    }

    container.innerHTML = "";
    paypalButtonRef.current?.close?.();

    const buttons = window.paypal.Buttons({
      style: {
        layout: "vertical",
        color: "gold",
        shape: "rect",
        label: "paypal"
      },
      createOrder: (_data, actions) =>
        actions.order.create({
          purchase_units: [
            {
              description: "Apoyo a AI Study Assistant",
              amount: {
                currency_code: currencyCode,
                value: safeAmount.toFixed(2)
              }
            }
          ]
        }),
      onApprove: async (_data, actions) => {
        const details = await actions.order.capture();
        setStatus(
          `Gracias${details.payer?.name?.given_name ? `, ${details.payer.name.given_name}` : ""}. Donacion recibida.`
        );
      },
      onError: (error) => {
        console.error("PayPal donation failed", error);
        setStatus("PayPal no pudo completar la donacion.");
      }
    });

    paypalButtonRef.current = buttons;
    void buttons.render(`#${containerId}`);
  }, [safeAmount, isSdkReady]);

  return (
    <div className="cyber-panel p-4">
      <div className="flex items-center gap-2">
        <Heart className="h-5 w-5 text-cyber-pink" />
        <p className="text-sm font-black uppercase tracking-wide text-cyber-muted">
          Apoya el proyecto
        </p>
      </div>
      <p className="mt-3 text-sm leading-6 text-cyber-muted">
        Tu apoyo ayuda a mantener la app, mejorar funciones educativas y cubrir
        costos de IA.
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {amounts.map((item) => (
          <button
            className={`rounded-md border px-3 py-2 text-sm font-black transition ${
              amount === item
                ? "border-cyber-cyan bg-cyber-cyan text-[#061015]"
                : "border-white/10 text-cyber-text hover:border-cyber-cyan/60"
            }`}
            key={item}
            onClick={() => setAmount(item)}
            type="button"
          >
            ${item} MXN
          </button>
        ))}
      </div>
      <label className="mt-3 block text-xs font-black uppercase tracking-wide text-cyber-muted">
        Monto personalizado
      </label>
      <div className="mt-2 flex items-center rounded-md border border-white/10 bg-[#080d18] px-3 focus-within:border-cyber-cyan">
        <span className="text-sm font-black text-cyber-muted">$</span>
        <input
          className="min-h-10 w-full bg-transparent px-2 text-sm font-bold text-cyber-text outline-none"
          min="1"
          onChange={(event) => setAmount(Number(event.target.value) || 1)}
          step="1"
          type="number"
          value={amount}
        />
        <span className="text-xs font-black text-cyber-muted">MXN</span>
      </div>
      <a
        className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md border border-cyber-pink/40 px-3 text-sm font-black text-cyber-pink transition hover:border-cyber-cyan hover:text-cyber-cyan"
        href={paypalUrl}
        onClick={onSupportClick}
        rel="noreferrer"
        target="_blank"
      >
        Donar ${safeAmount} MXN con PayPal
        <ExternalLink className="h-4 w-4" />
      </a>
      <div className="mt-3 min-h-10" id={containerId} />
      {status ? (
        <p className="mt-2 text-xs leading-5 text-cyber-gold">{status}</p>
      ) : null}
      <p className="mt-2 text-xs leading-5 text-cyber-muted">
        Gracias por ayudar a que mas estudiantes tengan herramientas accesibles.
      </p>
    </div>
  );
}

