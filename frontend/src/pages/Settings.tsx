import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Mail,
  Plug,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";
import { BRAND } from "../lib/brand";

const problems = [
  "Building WhatsApp integration from scratch takes weeks",
  "Managing QR sessions, webhooks, and delivery status is complex",
  "Your CRM or app needs a reliable API, not another UI to learn",
];

const solutions = [
  "REST API to connect WhatsApp, send bulk messages, and track delivery",
  "One API key — integrate into any platform in minutes",
  "We handle sessions, QR auth, rate limits, and message queue",
];

const steps = [
  { title: "Connect WhatsApp", desc: "Scan QR once from our dashboard" },
  { title: "Get API access", desc: "We provision your integration key" },
  { title: "Integrate anywhere", desc: "CRM, website, mobile app — your UI" },
];

export default function Settings() {
  return (
    <div className="page-shell max-w-5xl">
      <div className="glass-card p-5 mb-4 text-center relative overflow-hidden">
        <div className="relative">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-medium mb-2 border border-brand-100">
            <Sparkles className="w-3 h-3" />
            Developer Integration
          </div>
          <h1 className="text-xl font-semibold text-ink tracking-tight mb-1.5">
            Your Problem. Our Solution.
          </h1>
          <p className="text-xs text-ink-subtle max-w-lg mx-auto leading-relaxed">
            Integrate WhatsApp messaging into your platform without building everything yourself.
            {BRAND.name} makes it easy — you focus on your product.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-4">
        <div className="glass-card-solid p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 rounded-lg bg-rose-50">
              <Shield className="w-4 h-4 text-rose-500" />
            </div>
            <h2 className="text-sm font-semibold text-ink">Your Problem</h2>
          </div>
          <ul className="space-y-2">
            {problems.map((item) => (
              <li key={item} className="flex gap-2 text-xs text-ink-muted leading-relaxed">
                <span className="text-rose-400 shrink-0">✕</span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-card-solid p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 rounded-lg bg-brand-50">
              <Zap className="w-4 h-4 text-brand-600" />
            </div>
            <h2 className="text-sm font-semibold text-ink">Our Solution</h2>
          </div>
          <ul className="space-y-2">
            {solutions.map((item) => (
              <li key={item} className="flex gap-2 text-xs text-ink-muted leading-relaxed">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-500 shrink-0 mt-0.5" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="glass-card-solid p-4 mb-4">
        <h2 className="text-sm font-semibold text-ink mb-3">How We Make It Easy</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {steps.map((step, i) => (
            <div key={step.title} className="relative p-3 rounded-lg bg-surface-muted/50 border border-surface-border/50">
              <span className="text-[10px] font-bold text-brand-600 bg-brand-50 w-5 h-5 rounded-full flex items-center justify-center mb-2">
                {i + 1}
              </span>
              <h3 className="text-xs font-semibold text-ink mb-0.5">{step.title}</h3>
              <p className="text-[11px] text-ink-subtle leading-relaxed">{step.desc}</p>
              {i < steps.length - 1 && (
                <ArrowRight className="hidden md:block absolute -right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card-solid p-4 mb-4">
        <div className="flex items-center gap-2 mb-2">
          <Code2 className="w-4 h-4 text-ink-subtle" />
          <h2 className="text-sm font-semibold text-ink">API Preview</h2>
        </div>
        <p className="text-[11px] text-ink-subtle mb-2">
          Base URL:{" "}
          <code className="px-1.5 py-0.5 bg-surface-muted rounded text-brand-700 font-mono text-[10px]">
            http://localhost:8000/api/v1/external
          </code>
        </p>
        <div className="bg-slate-900 rounded-lg p-3 overflow-x-auto">
          <pre className="text-[11px] leading-relaxed font-mono text-slate-300">{`curl -X POST /external/send \\
  -H "X-API-Key: your_key" \\
  -d '{"connection_id":"...","phones":["919876543210"],"message":"Hello!"}'

POST /external/whatsapp/connect
GET  /external/whatsapp/{id}/qr
GET  /external/campaigns/{id}/progress`}</pre>
        </div>
      </div>

      <div className="glass-card p-5 text-center border-brand-100">
        <div className="inline-flex p-2 rounded-xl bg-brand-50 mb-2">
          <Plug className="w-6 h-6 text-brand-600" />
        </div>
        <h2 className="text-base font-semibold text-ink mb-1">Want API access for your platform?</h2>
        <p className="text-xs text-ink-subtle max-w-md mx-auto mb-3 leading-relaxed">
          Contact us to get your integration API key and documentation.
        </p>
        <a
          href={`mailto:${BRAND.supportEmail}?subject=${BRAND.name}%20API%20Integration`}
          className="btn-primary inline-flex text-sm !py-2"
        >
          <Mail className="w-3.5 h-3.5" />
          Contact Us for API Access
        </a>
        <p className="text-[10px] text-ink-faint mt-2">
          {BRAND.supportEmail}
        </p>
      </div>
    </div>
  );
}
