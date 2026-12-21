import { createContext, useContext, useEffect, useState } from "react";
export type Profile = { kullaniciAdi: string; rol: string };
export type Account = {
  id: number;
  ad: string;
  tur: string;
  acilisKurus: number;
  bakiyeKurus: number;
};
export type Category = {
  id: number;
  ad: string;
  tur: string;
  kullaniciId: number | null;
};
export type Entry = {
  id: number;
  hesapId: number;
  kategoriId: number;
  tutarKurus: number;
  tarih: string;
  aciklama: string;
};
export type Budget = {
  id: number;
  kategoriId: number;
  ay: string;
  sinirKurus: number;
};
export type Part = {
  kategoriId: number;
  ad: string;
  harcamaKurus: number;
  sinirKurus: number | null;
};
export type Report = {
  gelirKurus: number;
  giderKurus: number;
  netKurus: number;
  kategoriler: Part[];
};
export type Row = Account | Category | Entry | Budget;
export type Resource = "hesaplar" | "islemler" | "butceler" | "kategoriler";
export type Editor = { type: Resource; row?: Row };
export const Session = createContext<{
  profile: Profile;
  logout: () => void;
} | null>(null);
export const useSession = () => useContext(Session)!;
export const money = (n: number) =>
  new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export const amount = (n: number) => String(n / 100).replace(".", ",");
export function cents(raw: string) {
  if (!/^-?\d+([,.]\d{1,2})?$/.test(raw))
    throw Error("Tutarı 12,50 biçiminde yazın.");
  const [lira, kurus = ""] = raw.replace("-", "").split(/[,.]/);
  return (
    (raw.startsWith("-") ? -1 : 1) *
    (Number(lira) * 100 + Number(kurus.padEnd(2, "0")))
  );
}
export function localDate(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const labelDate = (iso: string) =>
  new Date(iso + "T12:00").toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export async function api<T>(
  path: string,
  method = "GET",
  data?: object,
  onHeaders?: (headers: Headers) => void,
): Promise<T> {
  const token = localStorage.getItem("token");
  const form = data instanceof URLSearchParams;
  const res = await fetch((import.meta.env.DEV ? "/api" : "") + "/" + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(!form && data ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? data : JSON.stringify(data),
  });
  if (res.status === 204) return undefined as T;
  const result = await res.json();
  if (!res.ok) {
    if (res.status === 401 && token && token === localStorage.getItem("token"))
      window.dispatchEvent(new Event("expired"));
    throw Error(
      typeof result.detail === "string"
        ? result.detail
        : "Girdiğiniz alanları ve tutar sınırlarını kontrol edin.",
    );
  }
  onHeaders?.(res.headers);
  return result;
}
export function useData<T>(load: () => Promise<T>, key: string) {
  const [state, set] = useState<{ key: string; data?: T; error?: string }>({
    key,
  });
  useEffect(() => {
    let active = true;
    set({ key });
    load()
      .then((data) => {
        if (active) set({ key, data });
      })
      .catch((e) => {
        if (active) set({ key, error: e.message });
      });
    return () => {
      active = false;
    };
  }, [key]);
  return state.key === key ? state : { key };
}
