"use client";

import { useEffect, useMemo, useState } from "react";
import { ListFilter, Search, X } from "lucide-react";
import { api } from "@/src/lib/api";
import type { GovernmentService } from "@/src/types";
import { ErrorState, LoadingState } from "@/components/ui/data-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ServiceCard } from "@/components/services/service-card";
import { useCitizenPreferences, type Language } from "@/components/providers/citizen-preferences";
import { localizeService } from "@/src/i18n/service-localization";
import { serviceDiscoveryText } from "@/src/i18n/service-discovery-localization";

const ALL_CATEGORIES = "__all_services__";

export function ServicesCatalog() {
  const { language, t } = useCitizenPreferences();
  const [services, setServices] = useState<GovernmentService[]>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const searchMode = query.trim().length > 0;

  useEffect(() => {
    let active = true;
    api.getServices("IN")
      .then((result) => { if (active) setServices(result); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  const catalogServices = useMemo(() => (services ?? []).filter((service) => service.government_level === "CENTRAL"), [services]);
  const localizedServices = useMemo(() => catalogServices.map((service) => localizeService(service, language)), [catalogServices, language]);
  const categories = useMemo(() => Array.from(new Set(catalogServices.map((service) => service.category)))
    .sort((first, second) => first.localeCompare(second))
    .map((value) => {
      const service = catalogServices.find((item) => item.category === value);
      return { value, label: service ? localizeService(service, language).category : value, count: catalogServices.filter((item) => item.category === value).length };
    }), [catalogServices, language]);
  const visibleServices = useMemo(() => localizedServices.filter((service) => {
    const canonical = catalogServices.find((item) => item.id === service.id);
    const searchable = `${service.name} ${service.department} ${service.category} ${service.description} ${canonical?.name ?? ""} ${canonical?.description ?? ""} ${service.service_key ?? ""}`;
    return (category === null || canonical?.category === category) && searchable.toLocaleLowerCase(language).includes(query.trim().toLocaleLowerCase(language));
  }), [catalogServices, category, language, localizedServices, query]);

  if (error) return <ErrorState>{t("catalogUnavailable")}</ErrorState>;
  if (!services) return <LoadingState label={t("loadingServices")} />;

  const selectedLabel = categories.find((item) => item.value === category)?.label ?? t("allServices");
  const categoryIsActive = category !== null;

  function clearQuery() {
    setQuery("");
    document.getElementById("service-search")?.focus();
  }

  return <div className="space-y-6">
    <div className="rounded-xl border border-border/80 bg-card/60 p-4 sm:p-5">
      <div className="grid gap-4 md:grid-cols-2 md:items-end">
        <div>
          <Label htmlFor="service-search" className="text-foreground">{t("searchServices")}</Label>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="service-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchServices")} className="min-h-11 border-border bg-background/80 py-2 pr-11 pl-9 hover:border-foreground/25" />
            {query ? <Button variant="ghost" size="icon-sm" onPress={clearQuery} aria-label={serviceDiscoveryText(language, "clearSearch")} className="absolute right-1 top-1/2 -translate-y-1/2"><X aria-hidden="true" /></Button> : null}
          </div>
        </div>
        <div>
          <Label htmlFor="service-category" className="text-foreground">{t("category")}</Label>
          <Select selectedKey={category ?? ALL_CATEGORIES} onSelectionChange={(key) => setCategory(String(key) === ALL_CATEGORIES ? null : String(key))} aria-label={t("category")}>
            <SelectTrigger id="service-category" className={`mt-2 min-h-11 border bg-background/80 px-3 text-foreground hover:border-foreground/25 ${categoryIsActive ? "border-primary/50 bg-primary/5 hover:border-primary/70" : "border-border"}`}><ListFilter className={categoryIsActive ? "size-4 text-primary" : "size-4 text-muted-foreground"} aria-hidden="true" /><SelectValue>{selectedLabel}</SelectValue></SelectTrigger>
            <SelectContent className="p-1"><SelectItem id={ALL_CATEGORIES} textValue={t("allServices")}>{t("allServices")}</SelectItem>{categories.map((item) => <SelectItem id={item.value} key={item.value} textValue={item.label}>{item.label} <span className="ml-auto text-muted-foreground">{item.count}</span></SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
    </div>
    <section aria-live="polite">
      {visibleServices.length === 0 ? <EmptyResults /> : searchMode ? <SearchResults language={language} query={query.trim()} services={visibleServices} /> : <ServiceGroup title={t("centralGovernmentServices")} services={visibleServices} />}
    </section>
  </div>;
}

function SearchResults({ language, query, services }: { language: Language; query: string; services: GovernmentService[] }) {
  return <div className="space-y-3"><div><h2 className="text-lg font-medium">{serviceDiscoveryText(language, "searchResultsFor", { query })}</h2><p className="mt-1 text-sm text-muted-foreground">{serviceDiscoveryText(language, "matchingServices", { count: services.length })}</p></div>{services.map((service) => <ServiceCard key={service.id} service={service} />)}</div>;
}

function ServiceGroup({ title, services }: { title: string; services: GovernmentService[] }) {
  if (services.length === 0) return null;
  return <section className="space-y-3"><div className="flex items-baseline justify-between gap-3 border-b pb-2"><h3 className="text-base font-semibold">{title}</h3><p className="text-sm text-muted-foreground">{services.length}</p></div>{services.map((service) => <ServiceCard key={service.id} service={service} />)}</section>;
}

function EmptyResults() {
  const { t } = useCitizenPreferences();
  return <div className="rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center"><p className="font-medium">{t("noServicesFound")}</p><p className="mt-1 text-sm text-muted-foreground">{t("changeSearch")}</p></div>;
}
