"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Flame,
  Calendar,
  Scissors,
  Users,
  Settings,
  MessageCircle,
  LogOut,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Save,
  Lock,
  ArrowLeft,
  Clock,
  RefreshCw,
  Pencil,
  Upload,
  X,
  Image as ImageIcon,
  BarChart3,
  CreditCard,
  Headphones,
  AlertTriangle,
  Eye,
  EyeOff,
  Pause,
  Play,
  Share2,
  Copy,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import BusinessDashboard from "@/components/BusinessDashboard";
import SubscriptionTab, { SubscriptionInfo } from "@/components/SubscriptionTab";
import SupportTab from "@/components/SupportTab";
import ThemeToggle from "@/components/ThemeToggle";
import EvolutionConnectCard from "@/components/EvolutionConnectCard";
import {
  validateBarberSchedule,
  validatePassword,
  validateWhatsAppInput,
} from "@/lib/validation";

interface AdminUser {
  id: string;
  email: string;
  name: string;
}

interface Barber {
  id: string;
  name: string;
  specialty: string;
  bio: string;
  photoUrl: string | null;
  commissionPct: number;
  workStart: string;
  workEnd: string;
  breakStart: string | null;
  breakEnd: string | null;
  active: boolean;
  isExample?: boolean;
  workDaysJson?: string;
}

interface Service {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  costCents: number;
  durationMin: number;
  active: boolean;
  isExample?: boolean;
}

interface Appointment {
  id: string;
  customerName: string;
  customerPhone: string;
  date: string;
  startTime: string;
  endTime: string;
  totalPriceCents: number;
  totalDurationMin: number;
  status: "CONFIRMED" | "COMPLETED" | "CANCELED";
  barber: { id: string; name: string };
  services: Array<{ id: string; serviceName: string; priceCents: number }>;
}

interface BarberBlock {
  id: string;
  barberId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string | null;
  barber: { id: string; name: string };
}

interface OpeningDay {
  label: string;
  closed: boolean;
  open: string;
  close: string;
}

interface ConfigData {
  slug?: string;
  publicUrl?: string;
  name: string;
  slogan: string;
  address: string;
  logoUrl: string | null;
  whatsappNumber: string;
  welcomeMessage: string;
  cancelNoticeHours: number;
  whatsappProvider: string;
  whatsappApiUrl?: string | null;
  whatsappApiKey?: string | null;
  whatsappInstance?: string | null;
  whatsappMetaToken?: string | null;
  whatsappMetaPhoneId?: string | null;
  openingHours: Record<string, OpeningDay>;
  whatsappConnected?: boolean;
  closedDates?: Array<{ date: string; reason?: string }>;
}

interface WhatsAppLog {
  id: string;
  phone: string;
  direction: "INBOUND" | "OUTBOUND";
  body: string;
  provider: string;
  status: string;
  createdAt: string;
}

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDateBR(dateStr: string) {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

function getTodayStr() {
  const dt = new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function formatPhoneBR(raw: string) {
  const digits = (raw || "").replace(/\D/g, "");
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return raw;
}

function parseWorkDays(json?: string): number[] {
  try {
    const parsed = JSON.parse(json || "[1,2,3,4,5,6]");
    return Array.isArray(parsed) && parsed.length ? parsed.map(Number) : [1, 2, 3, 4, 5, 6];
  } catch {
    return [1, 2, 3, 4, 5, 6];
  }
}

const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DURATION_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 105, 120];

function getInitials(name: string) {
  return name
    .replace(/"[^"]*"/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function AdminDashboard() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "forgot">("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [setupName, setSetupName] = useState("");
  const [setupConfirmPassword, setSetupConfirmPassword] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotFeedback, setForgotFeedback] = useState<{
    text: string;
    previewUrl?: string;
  } | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginChallengeRequired, setLoginChallengeRequired] = useState(false);
  const [loginChallengeNums, setLoginChallengeNums] = useState<[number, number]>([4, 5]);
  const [loginChallengeAnswer, setLoginChallengeAnswer] = useState("");
  const [newClosedDate, setNewClosedDate] = useState("");
  const [newClosedReason, setNewClosedReason] = useState("");

  const [tab, setTab] = useState<
    | "dashboard"
    | "agenda"
    | "services"
    | "barbers"
    | "config"
    | "whatsapp"
    | "subscription"
    | "support"
  >("dashboard");
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    type?: "ok" | "err";
    undoAppointmentId?: string;
  } | null>(null);
  const [confirmCancelApptId, setConfirmCancelApptId] = useState<string | null>(null);
  const [confirmDeleteSvcId, setConfirmDeleteSvcId] = useState<string | null>(null);
  const [deletingSvcId, setDeletingSvcId] = useState<string | null>(null);
  const [confirmDeleteBarberId, setConfirmDeleteBarberId] = useState<string | null>(null);
  const [deletingBarberId, setDeletingBarberId] = useState<string | null>(null);
  const [pauseBarberId, setPauseBarberId] = useState<string | null>(null);
  const [pauseBarberForm, setPauseBarberForm] = useState({
    date: getTodayStr(),
    startTime: "09:00",
    endTime: "19:00",
    reason: "",
  });
  const [savingBarberPause, setSavingBarberPause] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Data
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [blocks, setBlocks] = useState<BarberBlock[]>([]);
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [logs, setLogs] = useState<WhatsAppLog[]>([]);

  // Agenda filters
  const [filterDate, setFilterDate] = useState<string>(getTodayStr());
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);
  const [checklistDismissed, setChecklistDismissed] = useState(false);
  const [linkShared, setLinkShared] = useState(false);
  const [filterBarberId, setFilterBarberId] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [waLogFilter, setWaLogFilter] = useState<"ALL" | "INBOUND" | "OUTBOUND">("ALL");

  // Change Password form
  const [pwdForm, setPwdForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Edit Service state
  const [editingSvcId, setEditingSvcId] = useState<string | null>(null);
  const [editSvcForm, setEditSvcForm] = useState({
    name: "",
    description: "",
    priceReais: "",
    costReais: "0,00",
    durationMin: "30",
  });

  // New Service form
  const [newSvc, setNewSvc] = useState({
    name: "",
    description: "",
    priceReais: "45",
    costReais: "0",
    durationMin: "30",
  });

  // Edit Barber state
  const [editingBarberId, setEditingBarberId] = useState<string | null>(null);
  const [editBarberForm, setEditBarberForm] = useState({
    name: "",
    specialty: "",
    bio: "",
    photoUrl: "",
    commissionPct: "0",
    workStart: "09:00",
    workEnd: "19:00",
    breakStart: "",
    breakEnd: "",
    workDays: [1, 2, 3, 4, 5, 6] as number[],
  });

  // New Barber form
  const [newBarber, setNewBarber] = useState({
    name: "",
    specialty: "",
    bio: "",
    photoUrl: "",
    commissionPct: "0",
    workStart: "09:00",
    workEnd: "19:00",
    breakStart: "12:00",
    breakEnd: "13:00",
    workDays: [1, 2, 3, 4, 5, 6] as number[],
  });

  // New Block form
  const [newBlock, setNewBlock] = useState({
    barberId: "",
    date: getTodayStr(),
    startTime: "14:00",
    endTime: "16:00",
    reason: "",
  });

  function showToast(
    msg: string,
    type: "ok" | "err" = "ok",
    undoAppointmentId?: string
  ) {
    setToast({ text: msg, type, undoAppointmentId });
    setTimeout(
      () => setToast((cur) => (cur?.text === msg ? null : cur)),
      undoAppointmentId ? 8000 : 4500
    );
  }

  async function uploadImageFile(file: File): Promise<string | null> {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Erro ao enviar imagem.");
        return null;
      }
      showToast("Imagem enviada!");
      return data.url as string;
    } catch {
      showToast("Falha ao enviar imagem.");
      return null;
    } finally {
      setUploading(false);
    }
  }

  async function checkAuth() {
    try {
      const res = await fetch("/api/admin/me");
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user && data.user.barbershopId) {
          setUser(data.user);
          setNeedsSetup(false);
        } else {
          setUser(null);
          setNeedsSetup(Boolean(data.needsSetup));
        }
      } else {
        setUser(null);
      }
    } finally {
      setAuthChecked(true);
    }
  }

  useEffect(() => {
    checkAuth();
    try {
      setChecklistDismissed(localStorage.getItem("checklist-dismissed") === "1");
      setLinkShared(localStorage.getItem("link-shared") === "1");
    } catch {}
  }, []);

  async function loadAllData() {
    const subRes = await fetch("/api/admin/subscription");
    let isBlockedNow = false;
    if (subRes.ok) {
      const subData = await subRes.json();
      setSubscription(subData.subscription);
      isBlockedNow = Boolean(subData.subscription?.isBlocked);
      if (isBlockedNow && tab !== "subscription" && tab !== "support") {
        setTab("subscription");
      }
    }

    if (isBlockedNow) return;

    const params = new URLSearchParams();
    if (filterDate) params.set("date", filterDate);
    if (filterBarberId !== "all") params.set("barberId", filterBarberId);
    if (filterStatus !== "all") params.set("status", filterStatus);

    const [apptRes, svcRes, barbRes, blkRes, cfgRes, logRes] = await Promise.all([
      fetch(`/api/admin/appointments?${params.toString()}`),
      fetch("/api/admin/services"),
      fetch("/api/admin/barbers"),
      fetch("/api/admin/blocks"),
      fetch("/api/admin/config"),
      fetch("/api/admin/whatsapp-logs"),
    ]);

    if (apptRes.ok) setAppointments((await apptRes.json()).appointments || []);
    const upcomingRes = await fetch(
      `/api/admin/appointments?from=${getTodayStr()}&status=CONFIRMED`
    );
    if (upcomingRes.ok) {
      const list = (await upcomingRes.json()).appointments || [];
      setUpcoming(list.slice(0, 5));
    }
    if (svcRes.ok) setServices((await svcRes.json()).services || []);
    if (barbRes.ok) {
      const bList = (await barbRes.json()).barbers || [];
      setBarbers(bList);
      if (!newBlock.barberId && bList.length > 0) {
        setNewBlock((prev) => ({ ...prev, barberId: bList[0].id }));
      }
    }
    if (blkRes.ok) setBlocks((await blkRes.json()).blocks || []);
    if (cfgRes.ok) setConfig((await cfgRes.json()).config || null);
    if (logRes.ok) setLogs((await logRes.json()).messages || []);
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [tab]);

  useEffect(() => {
    if (user) {
      loadAllData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filterDate, filterBarberId, filterStatus]);

  function refreshLoginChallenge() {
    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 8) + 2;
    setLoginChallengeNums([a, b]);
    setLoginChallengeAnswer("");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    if (loginChallengeRequired) {
      if (
        Number(loginChallengeAnswer.trim()) !==
        loginChallengeNums[0] + loginChallengeNums[1]
      ) {
        setLoginError("Resposta da verificação de segurança incorreta. Tente novamente.");
        refreshLoginChallenge();
        return;
      }
    }
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresChallenge) {
          setLoginChallengeRequired(true);
          refreshLoginChallenge();
        }
        setLoginError(data.error || "Falha ao entrar.");
        return;
      }
      if (data.user?.role === "SUPER_ADMIN" && !data.user?.barbershopId) {
        window.location.href = "/super-admin";
        return;
      }
      setLoginChallengeRequired(false);
      setLoginChallengeAnswer("");
      setUser(data.user);
      setPassword("");
    } catch {
      setLoginError("Erro de conexão.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleFirstSetup(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    const firstPwdErr = validatePassword(password);
    if (firstPwdErr) {
      setLoginError(firstPwdErr);
      return;
    }
    if (password !== setupConfirmPassword) {
      setLoginError("A confirmação da senha não confere.");
      return;
    }
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: setupName || "Administrador",
          email,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Não foi possível criar o acesso.");
        return;
      }
      setNeedsSetup(false);
      setUser(data.user);
      setPassword("");
      setSetupConfirmPassword("");
    } catch {
      setLoginError("Erro de conexão.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setForgotFeedback(null);
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Não foi possível enviar o link.");
        return;
      }
      setForgotFeedback({
        text: data.message,
        previewUrl: data.previewUrl,
      });
    } catch {
      setLoginError("Erro de conexão.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setUser(null);
  }

  async function updateAppointmentStatus(
    id: string,
    status: "CONFIRMED" | "COMPLETED" | "CANCELED"
  ) {
    const res = await fetch(`/api/admin/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setConfirmCancelApptId(null);
      if (status === "CANCELED") {
        showToast("Agendamento cancelado.", "ok", id);
      } else if (status === "CONFIRMED") {
        showToast("Agendamento reativado!");
      } else {
        showToast("Agendamento concluído!");
      }
      loadAllData();
    } else {
      showToast(data.error || "Erro ao atualizar agendamento.", "err");
    }
  }

  // Services CRUD
  function startEditService(svc: Service) {
    setEditingSvcId(svc.id);
    setEditSvcForm({
      name: svc.name,
      description: svc.description,
      priceReais: (svc.priceCents / 100).toFixed(2).replace(".", ","),
      costReais: ((svc.costCents || 0) / 100).toFixed(2).replace(".", ","),
      durationMin: String(svc.durationMin),
    });
  }

  async function handleSaveServiceEdit(e: React.FormEvent, id: string) {
    e.preventDefault();
    const parsedPrice = parseFloat(editSvcForm.priceReais.replace(",", "."));
    const parsedCost =
      editSvcForm.costReais.trim() === ""
        ? 0
        : parseFloat(editSvcForm.costReais.replace(",", "."));
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      showToast("O preço do serviço deve ser maior que zero.", "err");
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      showToast("O custo do serviço não pode ser negativo.", "err");
      return;
    }
    const priceCents = Math.round(parsedPrice * 100);
    const costCents = Math.round(parsedCost * 100);
    const res = await fetch(`/api/admin/services/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editSvcForm.name,
        description: editSvcForm.description,
        priceCents,
        costCents,
        durationMin: Number(editSvcForm.durationMin) || 30,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEditingSvcId(null);
      showToast("Serviço atualizado com sucesso!");
      loadAllData();
    } else {
      showToast(data.error || "Erro ao atualizar serviço.", "err");
    }
  }

  async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    const parsedPrice = parseFloat(newSvc.priceReais.replace(",", "."));
    const parsedCost =
      newSvc.costReais.trim() === ""
        ? 0
        : parseFloat(newSvc.costReais.replace(",", "."));
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      showToast("O preço do serviço deve ser maior que zero.", "err");
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      showToast("O custo do serviço não pode ser negativo.", "err");
      return;
    }
    const priceCents = Math.round(parsedPrice * 100);
    const costCents = Math.round(parsedCost * 100);
    const res = await fetch("/api/admin/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newSvc.name,
        description: newSvc.description,
        priceCents,
        costCents,
        durationMin: Number(newSvc.durationMin) || 30,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setNewSvc({
        name: "",
        description: "",
        priceReais: "45",
        costReais: "0",
        durationMin: "30",
      });
      showToast("Serviço adicionado!");
      loadAllData();
    } else {
      showToast(data.error || "Erro ao adicionar serviço.", "err");
    }
  }

  async function toggleServiceActive(svc: Service) {
    const nextActive = !svc.active;
    const res = await fetch(`/api/admin/services/${svc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: nextActive }),
    });
    if (res.ok) {
      setServices((prev) =>
        prev.map((item) =>
          item.id === svc.id ? { ...item, active: nextActive } : item
        )
      );
      showToast(svc.active ? "Serviço pausado." : "Serviço reativado.");
      loadAllData();
    } else {
      const data = await res.json().catch(() => ({}));
      showToast(data.error || "Erro ao atualizar status do serviço.", "err");
    }
  }

  async function handleDeleteService(svc: Service) {
    setDeletingSvcId(svc.id);
    try {
      const res = await fetch(`/api/admin/services/${svc.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setConfirmDeleteSvcId(null);
        showToast(
          data.softDeleted
            ? data.message || "Serviço pausado pois possui agendamentos vinculados."
            : "Serviço excluído com sucesso."
        );
        loadAllData();
      } else {
        showToast(data.error || "Erro ao excluir serviço.", "err");
      }
    } finally {
      setDeletingSvcId(null);
    }
  }

  // Barbers CRUD
  function startEditBarber(b: Barber) {
    setEditingBarberId(b.id);
    setEditBarberForm({
      name: b.name,
      specialty: b.specialty,
      bio: b.bio,
      photoUrl: b.photoUrl || "",
      commissionPct: String(b.commissionPct || 0),
      workStart: b.workStart,
      workEnd: b.workEnd,
      breakStart: b.breakStart || "",
      breakEnd: b.breakEnd || "",
      workDays: parseWorkDays(b.workDaysJson),
    });
  }

  async function handleSaveBarberEdit(e: React.FormEvent, id: string) {
    e.preventDefault();
    const commissionPct =
      editBarberForm.commissionPct.trim() === ""
        ? 0
        : Number(editBarberForm.commissionPct);
    const scheduleErr = validateBarberSchedule({
      workStart: editBarberForm.workStart,
      workEnd: editBarberForm.workEnd,
      breakStart: editBarberForm.breakStart || null,
      breakEnd: editBarberForm.breakEnd || null,
      commissionPct,
    });
    if (scheduleErr) {
      showToast(scheduleErr, "err");
      return;
    }

    const res = await fetch(`/api/admin/barbers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editBarberForm.name,
        specialty: editBarberForm.specialty,
        bio: editBarberForm.bio,
        photoUrl: editBarberForm.photoUrl || null,
        commissionPct,
        workStart: editBarberForm.workStart,
        workEnd: editBarberForm.workEnd,
        breakStart: editBarberForm.breakStart || null,
        breakEnd: editBarberForm.breakEnd || null,
        workDays: editBarberForm.workDays,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEditingBarberId(null);
      showToast("Dados do profissional atualizados!");
      loadAllData();
    } else {
      showToast(data.error || "Erro ao atualizar profissional.", "err");
    }
  }

  async function handleAddBarber(e: React.FormEvent) {
    e.preventDefault();
    const commissionPct =
      newBarber.commissionPct.trim() === ""
        ? 0
        : Number(newBarber.commissionPct);
    const scheduleErr = validateBarberSchedule({
      workStart: newBarber.workStart,
      workEnd: newBarber.workEnd,
      breakStart: newBarber.breakStart || null,
      breakEnd: newBarber.breakEnd || null,
      commissionPct,
    });
    if (scheduleErr) {
      showToast(scheduleErr, "err");
      return;
    }

    const res = await fetch("/api/admin/barbers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newBarber,
        photoUrl: newBarber.photoUrl || null,
        commissionPct,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setNewBarber({
        name: "",
        specialty: "",
        bio: "",
        photoUrl: "",
        commissionPct: "0",
        workStart: "09:00",
        workEnd: "19:00",
        breakStart: "12:00",
        breakEnd: "13:00",
        workDays: [1, 2, 3, 4, 5, 6],
      });
      showToast("Barbeiro cadastrado!");
      loadAllData();
    } else {
      showToast(data.error || "Erro ao cadastrar barbeiro.", "err");
    }
  }

  async function toggleBarberActive(barber: Barber) {
    const nextActive = !barber.active;
    const res = await fetch(`/api/admin/barbers/${barber.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: nextActive }),
    });
    if (res.ok) {
      setBarbers((prev) =>
        prev.map((item) =>
          item.id === barber.id ? { ...item, active: nextActive } : item
        )
      );
      showToast(barber.active ? "Barbeiro desativado." : "Barbeiro reativado.");
      loadAllData();
    } else {
      const data = await res.json().catch(() => ({}));
      showToast(data.error || "Erro ao atualizar status do barbeiro.", "err");
    }
  }

  async function handleDeleteBarber(barber: Barber) {
    setDeletingBarberId(barber.id);
    try {
      const res = await fetch(`/api/admin/barbers/${barber.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setConfirmDeleteBarberId(null);
        showToast(
          data.softDeleted
            ? data.message || "Barbeiro desativado pois possui agendamentos no histórico."
            : "Barbeiro excluído com sucesso."
        );
        loadAllData();
      } else {
        showToast(data.error || "Erro ao excluir barbeiro.", "err");
      }
    } finally {
      setDeletingBarberId(null);
    }
  }

  function openBarberPause(barber: Barber) {
    if (pauseBarberId === barber.id) {
      setPauseBarberId(null);
      return;
    }
    setConfirmDeleteBarberId(null);
    setPauseBarberId(barber.id);
    setPauseBarberForm({
      date: getTodayStr(),
      startTime: barber.workStart || "09:00",
      endTime: barber.workEnd || "19:00",
      reason: "",
    });
  }

  async function handleSaveBarberPause(e: React.FormEvent, barberId: string) {
    e.preventDefault();
    if (!pauseBarberForm.date) {
      showToast("Selecione a data da ausência.", "err");
      return;
    }
    if (pauseBarberForm.startTime >= pauseBarberForm.endTime) {
      showToast("O horário de término deve ser maior que o de início.", "err");
      return;
    }
    setSavingBarberPause(true);
    try {
      const res = await fetch("/api/admin/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId,
          date: pauseBarberForm.date,
          startTime: pauseBarberForm.startTime,
          endTime: pauseBarberForm.endTime,
          reason: pauseBarberForm.reason.trim() || "Ausência / Pausa",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPauseBarberId(null);
        showToast("Pausa / ausência registrada na agenda do barbeiro!");
        loadAllData();
      } else {
        showToast(data.error || "Erro ao registrar pausa.", "err");
      }
    } finally {
      setSavingBarberPause(false);
    }
  }

  async function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newBlock),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setNewBlock((prev) => ({ ...prev, reason: "" }));
      showToast("Bloqueio de agenda criado!");
      loadAllData();
    } else {
      showToast(data.error || "Erro ao criar bloqueio.", "err");
    }
  }

  async function handleDeleteBlock(id: string) {
    const res = await fetch(`/api/admin/blocks/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Bloqueio removido.");
      loadAllData();
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;

    const waCheck = validateWhatsAppInput(config.whatsappNumber || "");
    if (!waCheck.valid) {
      showToast(waCheck.error || "Número de WhatsApp inválido.", "err");
      return;
    }

    const hours = Number(config.cancelNoticeHours);
    if (!Number.isFinite(hours) || hours < 0 || hours > 168) {
      showToast(
        "A antecedência mínima para cancelamento deve ser entre 0 e 168 horas.",
        "err"
      );
      return;
    }

    const res = await fetch("/api/admin/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      showToast("Configurações salvas com sucesso!");
      loadAllData();
    } else {
      showToast(data.error || "Erro ao salvar configurações.", "err");
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdFeedback(null);

    const pwdErr = validatePassword(pwdForm.newPassword);
    if (pwdErr) {
      setPwdFeedback({
        type: "err",
        text: pwdErr,
      });
      return;
    }

    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdFeedback({
        type: "err",
        text: "A confirmação da nova senha não confere.",
      });
      return;
    }

    setPwdLoading(true);
    try {
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdFeedback({
          type: "err",
          text: data.error || "Não foi possível alterar a senha.",
        });
        return;
      }
      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPwdFeedback({
        type: "ok",
        text: "Senha alterada com sucesso! Use a nova senha no próximo login.",
      });
      showToast("Senha do painel alterada!");
    } catch {
      setPwdFeedback({ type: "err", text: "Erro de conexão ao alterar senha." });
    } finally {
      setPwdLoading(false);
    }
  }

  const groupedByBarber = useMemo(() => {
    const visibleBarbers =
      filterBarberId === "all"
        ? barbers
        : barbers.filter((b) => b.id === filterBarberId);

    const groups = visibleBarbers.map((barber) => ({
      barber,
      items: appointments.filter((a) => a.barber.id === barber.id),
    }));

    // Include any appointment whose barber isn't in the active list
    const knownIds = new Set(visibleBarbers.map((b) => b.id));
    const extras = appointments.filter((a) => !knownIds.has(a.barber.id));
    if (extras.length > 0) {
      const extraMap = new Map<string, { barber: Barber; items: Appointment[] }>();
      for (const appt of extras) {
        const cur = extraMap.get(appt.barber.id) || {
          barber: {
            id: appt.barber.id,
            name: appt.barber.name,
            specialty: "",
            bio: "",
            photoUrl: null,
            commissionPct: 0,
            workStart: "",
            workEnd: "",
            breakStart: null,
            breakEnd: null,
            active: false,
          },
          items: [],
        };
        cur.items.push(appt);
        extraMap.set(appt.barber.id, cur);
      }
      groups.push(...Array.from(extraMap.values()));
    }

    return groups;
  }, [barbers, appointments, filterBarberId]);

  const stats = useMemo(() => {
    const confirmed = appointments.filter((a) => a.status === "CONFIRMED").length;
    const completed = appointments.filter((a) => a.status === "COMPLETED").length;
    const canceled = appointments.filter((a) => a.status === "CANCELED").length;
    const revenueCents = appointments
      .filter((a) => a.status === "COMPLETED")
      .reduce((acc, a) => acc + a.totalPriceCents, 0);
    return { confirmed, completed, canceled, revenueCents };
  }, [appointments]);

  useEffect(() => {
    const tabLabels: Record<string, string> = {
      dashboard: "Dashboard",
      agenda: "Agenda",
      services: "Serviços",
      barbers: "Barbeiros",
      config: "Configurações",
      whatsapp: "WhatsApp",
      subscription: "Assinatura",
      support: "Suporte",
    };
    const shop = config?.name || "Corte Agendado";
    document.title = user
      ? `${tabLabels[tab] || "Painel"} — ${shop}`
      : `Entrar — ${shop}`;
  }, [config?.name, tab, user]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[var(--md-bg)] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#D97706] border-t-transparent animate-spin" />
        <p className="text-sm text-[var(--md-on-surface-variant)]">
          Carregando painel...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[var(--md-bg)] text-[var(--md-on-surface)] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] rounded-[12px] p-7 shadow-2xl">
          <div className="flex justify-end mb-2">
            <ThemeToggle />
          </div>
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-[10px] bg-[var(--md-primary-container)] border border-[#D97706]/40 flex items-center justify-center mb-3 shadow-lg">
              <Flame className="w-7 h-7 text-[var(--md-primary)]" />
            </div>
            <h1 className="font-serif text-2xl font-bold">
              {needsSetup
                ? "Primeiro Acesso"
                : authMode === "forgot"
                ? "Recuperar Senha"
                : "Painel Administrativo"}
            </h1>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
              {needsSetup
                ? "Cadastre seu e-mail e senha de administrador para começar"
                : authMode === "forgot"
                ? "Informe seu e-mail cadastrado para receber o link de redefinição"
                : "Corte Agendado"}
            </p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
              {loginError}
            </div>
          )}

          {needsSetup ? (
            <form onSubmit={handleFirstSetup} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  Seu Nome
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: João Silva"
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 focus:border-[#D97706] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  E-mail de Acesso
                </label>
                <input
                  type="email"
                  required
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 focus:border-[#D97706] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  Crie uma Senha (mín. 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 focus:border-[#D97706] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  Confirmar Senha
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={setupConfirmPassword}
                  onChange={(e) => setSetupConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 focus:border-[#D97706] focus:outline-none text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <Lock className="w-4 h-4" />
                {loginLoading ? "Cadastrando..." : "Cadastrar e Entrar"}
              </button>
            </form>
          ) : authMode === "forgot" ? (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              {forgotFeedback && (
                <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs space-y-2">
                  <p>{forgotFeedback.text}</p>
                  {forgotFeedback.previewUrl && (
                    <a
                      href={forgotFeedback.previewUrl}
                      className="inline-block underline font-semibold text-[#D97706] break-all"
                    >
                      Abrir link de redefinição agora
                    </a>
                  )}
                </div>
              )}
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-xs text-zinc-300 font-medium mb-1"
                >
                  E-mail cadastrado
                </label>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus
                  required
                  placeholder="seu@email.com"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#121212] text-[#F5F2ED] caret-[#F59E0B] border border-zinc-700 focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/40 text-base"
                />
              </div>
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full min-h-[48px] py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white font-semibold text-sm transition"
              >
                {loginLoading ? "Enviando..." : "Enviar Link de Recuperação"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setLoginError(null);
                  setForgotFeedback(null);
                }}
                className="w-full py-2 text-xs text-zinc-400 hover:text-zinc-200 transition"
              >
                Voltar para o login
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-login-email"
                  className="block text-xs text-zinc-300 font-medium mb-1"
                >
                  E-mail
                </label>
                <input
                  id="admin-login-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus
                  required
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#121212] text-[#F5F2ED] caret-[#F59E0B] border border-zinc-700 focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/40 text-base"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="admin-login-password"
                    className="block text-xs text-zinc-300 font-medium"
                  >
                    Senha
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("forgot");
                      setForgotEmail(email);
                      setLoginError(null);
                      setForgotFeedback(null);
                    }}
                    className="text-[11px] text-[#D97706] hover:underline"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[48px] pl-4 pr-12 py-3 rounded-xl bg-[#121212] text-[#F5F2ED] caret-[#F59E0B] border border-zinc-700 focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/40 text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#F59E0B] transition"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              {loginChallengeRequired && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2">
                  <label
                    htmlFor="admin-login-challenge"
                    className="block text-xs font-semibold text-amber-300"
                  >
                    Verificação de segurança: quanto é {loginChallengeNums[0]} +{" "}
                    {loginChallengeNums[1]}?
                  </label>
                  <input
                    id="admin-login-challenge"
                    type="number"
                    required
                    value={loginChallengeAnswer}
                    onChange={(e) => setLoginChallengeAnswer(e.target.value)}
                    placeholder="Digite o resultado"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#121212] text-[#F5F2ED] border border-zinc-700 focus:border-[#F59E0B] text-sm"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full min-h-[48px] py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <Lock className="w-4 h-4" />
                {loginLoading ? "Entrando..." : "Entrar no Painel"}
              </button>
            </form>
          )}

          {!needsSetup && authMode === "login" && (
            <div className="mt-6 border-t border-[var(--md-outline-variant)] pt-5 text-center">
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Ainda não tem conta?
              </p>
              <Link
                href="/cadastro"
                className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#D97706]/60 px-4 py-3 text-sm font-semibold text-[#D97706] transition hover:bg-[#D97706] hover:text-white"
              >
                Criar conta grátis — testar 14 dias
              </Link>
              <p className="mt-2 text-[11px] text-zinc-500">
                Sem cartão de crédito para começar
              </p>
            </div>
          )}

          <div className="mt-5 text-center space-y-2">
            <Link
              href="/"
              className="text-xs text-zinc-400 hover:text-[#D97706] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar à página de agendamento
            </Link>
            <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500">
              <Link href="/termos" className="hover:text-[#D97706] underline">
                Termos de Uso
              </Link>
              <span>•</span>
              <Link href="/privacidade" className="hover:text-[#D97706] underline">
                Privacidade (LGPD)
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--md-bg)] text-[var(--md-on-surface)] transition-colors">
      {/* Header */}
      <header className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {config?.logoUrl ? (
              <img
                src={config.logoUrl}
                alt={config.name}
                className="w-10 h-10 rounded-lg object-cover border border-[var(--md-outline)] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-[var(--md-primary-container)] border border-[#D97706]/40 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 text-[var(--md-primary)]" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-serif font-bold text-base sm:text-lg leading-tight truncate">
                {config?.name || "Corte Agendado"}
              </h1>
              <p className="text-xs text-[var(--md-on-surface-variant)] truncate">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />
            {config?.slug && (
              <button
                type="button"
                onClick={() => {
                  const url =
                    config.publicUrl ||
                    `${window.location.origin}/b/${config.slug}`;
                  navigator.clipboard?.writeText(url);
                  showToast("Link da barbearia copiado!");
                }}
                className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3 rounded-lg bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] text-xs font-semibold text-[var(--md-primary)] border border-[var(--md-outline-variant)] transition"
                title="Copiar link público de agendamento"
              >
                Copiar Link
              </button>
            )}
            <Link
              href={config?.slug ? `/b/${config.slug}` : "/"}
              className="min-h-[44px] inline-flex items-center justify-center px-3 rounded-lg bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] text-xs font-semibold text-[var(--md-on-surface)] border border-[var(--md-outline-variant)] transition"
            >
              Ver Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sair do painel"
              className="min-h-[44px] min-w-[44px] px-2 gap-1.5 rounded-lg bg-[var(--md-surface-container)] hover:bg-red-950/60 text-[var(--md-on-surface)] hover:text-red-400 border border-[var(--md-outline-variant)] flex items-center justify-center transition"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline text-xs font-semibold">Sair</span>
            </button>
          </div>
        </div>

        {/* M3 Main Navigation */}
        <nav
          aria-label="Menu principal do painel"
          className="max-w-6xl mx-auto px-4 flex gap-1.5 overflow-x-auto md:flex-wrap md:overflow-visible pb-2.5"
        >
          {[
            { id: "dashboard", label: "Dashboard", icon: BarChart3, alwaysAllowed: false },
            { id: "agenda", label: "Agenda", icon: Calendar, alwaysAllowed: false },
            { id: "services", label: "Serviços", icon: Scissors, alwaysAllowed: false },
            { id: "barbers", label: "Barbeiros", icon: Users, alwaysAllowed: false },
            { id: "config", label: "Configurações", icon: Settings, alwaysAllowed: false },
            { id: "whatsapp", label: "WhatsApp", icon: MessageCircle, alwaysAllowed: false },
            { id: "subscription", label: "Assinatura", icon: CreditCard, alwaysAllowed: true },
            { id: "support", label: "Suporte", icon: Headphones, alwaysAllowed: true },
          ].map((item) => {
            const Icon = item.icon;
            const isLocked = Boolean(subscription?.isBlocked) && !item.alwaysAllowed;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isLocked}
                aria-current={active ? "page" : undefined}
                onClick={() => !isLocked && setTab(item.id as typeof tab)}
                title={
                  isLocked
                    ? "Bloqueado por pendência na assinatura — regularize na aba Assinatura"
                    : undefined
                }
                className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 shrink-0 border transition ${
                  isLocked
                    ? "border-transparent text-zinc-500 cursor-not-allowed opacity-50"
                    : active
                    ? "bg-[var(--md-primary-container)] border-[#D97706] text-[var(--md-primary)]"
                    : "border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]"
                }`}
              >
                {isLocked ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Trial 14-Day Banner */}
      {subscription && subscription.status === "TRIAL" && (
        <div className="bg-sky-950/60 border-b border-sky-500/40 px-4 py-3">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-sky-100">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                <strong>Período de teste grátis:</strong> restam{" "}
                <strong>{subscription.trialDaysRemaining ?? subscription.daysUntilDue} dia(s)</strong>{" "}
                para aproveitar todos os recursos sem custo.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("subscription")}
              className="self-start sm:self-center px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs font-semibold shrink-0 transition"
            >
              Ativar Plano (R$ 49,99/mês)
            </button>
          </div>
        </div>
      )}

      {/* Subscription Grace Period / Blocked Banner */}
      {subscription && subscription.status === "GRACE_PERIOD" && (
        <div className="bg-amber-950/60 border-b border-[#D97706]/50 px-4 py-3">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-amber-100">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>
                <strong>Assinatura vencida:</strong> restam{" "}
                <strong>{subscription.graceDaysRemaining} dia(s)</strong> do prazo de 5
                dias de tolerância antes do bloqueio do painel.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("subscription")}
              className="self-start sm:self-center px-3.5 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold shrink-0 transition"
            >
              Regularizar Agora (R$ 49,99)
            </button>
          </div>
        </div>
      )}

      {subscription && subscription.status === "BLOCKED" && (
        <div className="bg-red-950/70 border-b border-red-500/50 px-4 py-3">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-red-100">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-red-400 shrink-0" />
              <span>
                <strong>Painel administrativo bloqueado:</strong> assinatura vencida há{" "}
                {subscription.daysOverdue} dias (prazo de 5 dias encerrado). Apenas{" "}
                <strong>Assinatura</strong> e <strong>Suporte</strong> estão liberados.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("subscription")}
              className="self-start sm:self-center px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shrink-0 transition"
            >
              Pagar e Desbloquear
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl text-white text-sm font-medium shadow-xl flex items-center gap-3 ${
            toast.type === "err"
              ? "bg-red-600 border border-red-400/50"
              : "bg-[#D97706] border border-amber-400/40"
          }`}
        >
          <span>{toast.text}</span>
          {toast.undoAppointmentId && (
            <button
              type="button"
              onClick={() =>
                updateAppointmentStatus(toast.undoAppointmentId!, "CONFIRMED")
              }
              className="shrink-0 px-2.5 py-1 rounded-lg bg-black/25 hover:bg-black/40 text-xs font-bold underline underline-offset-2 transition"
            >
              Desfazer
            </button>
          )}
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-6">
        {/* SUBSCRIPTION TAB */}
        {tab === "subscription" && (
          <SubscriptionTab
            onStatusChange={(updatedSub) => {
              const wasBlocked = subscription?.isBlocked;
              setSubscription(updatedSub);
              if (wasBlocked && !updatedSub.isBlocked) {
                loadAllData();
              }
            }}
          />
        )}

        {/* SUPPORT TAB */}
        {tab === "support" && <SupportTab />}

        {/* DASHBOARD TAB */}
        {!subscription?.isBlocked && tab === "dashboard" && config && (() => {
          const publicUrl =
            config.publicUrl ||
            (typeof window !== "undefined" && config.slug
              ? `${window.location.origin}/b/${config.slug}`
              : "");
          const activeServices = services.filter((x) => x.active).length;
          const activeBarbers = barbers.filter((x) => x.active).length;
          const examplePending =
            services.some((x) => x.isExample && !x.active) ||
            barbers.some((x) => x.isExample && !x.active);
          const steps = [
            {
              done: activeServices > 0,
              label: examplePending
                ? "Revisar os serviços de exemplo e publicar os seus"
                : "Cadastrar e publicar seus serviços",
              action: () => setTab("services"),
              cta: "Serviços",
            },
            {
              done: activeBarbers > 0,
              label: "Cadastrar e publicar seus barbeiros",
              action: () => setTab("barbers"),
              cta: "Barbeiros",
            },
            {
              done: Boolean(config.address?.trim()),
              label: "Conferir endereço e horários de funcionamento",
              action: () => setTab("config"),
              cta: "Configurações",
            },
            {
              done: Boolean(config.whatsappConnected),
              label: "Conectar o WhatsApp para confirmações automáticas",
              action: () => setTab("whatsapp"),
              cta: "WhatsApp",
            },
            {
              done: linkShared,
              label: "Compartilhar seu link de agendamento",
              action: () => {
                document
                  .getElementById("share-link-card")
                  ?.scrollIntoView({ behavior: "smooth" });
              },
              cta: "Compartilhar",
            },
          ];
          const doneCount = steps.filter((x) => x.done).length;
          const showChecklist = !checklistDismissed && doneCount < steps.length;
          const markShared = () => {
            setLinkShared(true);
            try {
              localStorage.setItem("link-shared", "1");
            } catch {}
          };
          return (
            <div className="space-y-4 mb-6">
              {!config.whatsappConnected && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-100 flex flex-wrap items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span className="flex-1">
                    WhatsApp desconectado: clientes não recebem confirmação
                    automática até você conectar.
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab("whatsapp")}
                    className="px-3 py-1.5 rounded-lg bg-[#D97706] text-white text-xs font-semibold"
                  >
                    Conectar agora
                  </button>
                </div>
              )}
              {showChecklist && (
                <div className="rounded-2xl border border-zinc-800 bg-[#27272A] p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-lg font-bold">
                        Primeiros passos
                      </h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {doneCount} de {steps.length} concluídos. Serviços e
                        barbeiros de exemplo ficam fora da página pública até
                        você publicar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setChecklistDismissed(true);
                        try {
                          localStorage.setItem("checklist-dismissed", "1");
                        } catch {}
                      }}
                      className="text-xs text-zinc-400 hover:text-zinc-200 shrink-0"
                    >
                      Ocultar
                    </button>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-[#D97706] transition-all"
                      style={{ width: `${(doneCount / steps.length) * 100}%` }}
                    />
                  </div>
                  <ul className="mt-4 space-y-2">
                    {steps.map((step) => (
                      <li
                        key={step.label}
                        className="flex items-center gap-3 rounded-xl bg-[#121212] border border-zinc-800 px-3 py-2.5"
                      >
                        {step.done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <span className="w-5 h-5 rounded-full border border-zinc-600 shrink-0" />
                        )}
                        <span
                          className={`flex-1 text-sm ${step.done ? "text-zinc-500 line-through" : "text-zinc-100"}`}
                        >
                          {step.label}
                        </span>
                        {!step.done && (
                          <button
                            type="button"
                            onClick={step.action}
                            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold shrink-0"
                          >
                            {step.cta}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div
                id="share-link-card"
                className="rounded-2xl border border-zinc-800 bg-[#27272A] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center"
              >
                {publicUrl && (
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=112x112&data=${encodeURIComponent(publicUrl)}`}
                    alt="QR code do link de agendamento"
                    className="w-24 h-24 rounded-xl bg-white p-1 shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h2 className="font-serif text-lg font-bold">
                    Seu link de agendamento
                  </h2>
                  <p className="text-sm text-[#D97706] break-all mt-1">
                    {publicUrl}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    Divulgue no Instagram, no WhatsApp e na barbearia com o QR
                    code ao lado.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(publicUrl);
                        markShared();
                        showToast("Link da barbearia copiado!");
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copiar link
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`Agende seu horário online: ${publicUrl}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={markShared}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Compartilhar no WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {!subscription?.isBlocked && tab === "dashboard" && <BusinessDashboard />}

        {/* AGENDA TAB */}
        {tab === "agenda" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Confirmados</p>
                <p className="text-2xl font-bold text-[#D97706] mt-1">{stats.confirmed}</p>
              </div>
              <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Concluídos</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.completed}</p>
              </div>
              <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Cancelados</p>
                <p className="text-2xl font-bold text-red-400 mt-1">{stats.canceled}</p>
              </div>
              <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Receita Concluída</p>
                <p className="text-2xl font-bold text-[#F4F4F5] mt-1">
                  {formatPrice(stats.revenueCents)}
                </p>
              </div>
            </div>

            <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Data</label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Dia anterior"
                    onClick={() => {
                      const base = filterDate || getTodayStr();
                      const dt = new Date(`${base}T12:00:00`);
                      dt.setDate(dt.getDate() - 1);
                      setFilterDate(dt.toISOString().slice(0, 10));
                    }}
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs text-[#F4F4F5]"
                  />
                  <button
                    type="button"
                    aria-label="Próximo dia"
                    onClick={() => {
                      const base = filterDate || getTodayStr();
                      const dt = new Date(`${base}T12:00:00`);
                      dt.setDate(dt.getDate() + 1);
                      setFilterDate(dt.toISOString().slice(0, 10));
                    }}
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterDate(getTodayStr())}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200"
                  >
                    Hoje
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Profissional</label>
                <select
                  value={filterBarberId}
                  onChange={(e) => setFilterBarberId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs text-[#F4F4F5]"
                >
                  <option value="all">Todos</option>
                  {barbers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Status</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs text-[#F4F4F5]"
                >
                  <option value="all">Todos</option>
                  <option value="CONFIRMED">Confirmados</option>
                  <option value="COMPLETED">Concluídos</option>
                  <option value="CANCELED">Cancelados</option>
                </select>
              </div>
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate("")}
                  className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300"
                >
                  Ver todas as datas
                </button>
              )}
              <button
                type="button"
                onClick={loadAllData}
                className="ml-auto px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Atualizar
              </button>
            </div>

            {upcoming.length > 0 && (
              <div className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4">
                <h3 className="text-sm font-bold mb-2">Próximos agendamentos</h3>
                <ul className="space-y-1.5 text-sm">
                  {upcoming.map((appt) => (
                    <li key={appt.id} className="flex flex-wrap gap-x-2 text-zinc-300">
                      <button
                        type="button"
                        onClick={() => setFilterDate(appt.date)}
                        className="text-[#D97706] font-semibold hover:underline"
                      >
                        {formatDateBR(appt.date)} às {appt.startTime}
                      </button>
                      <span>
                        {appt.customerName} com {appt.barber.name} (
                        {appt.services.map((x) => x.serviceName).join(", ")})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Quick Barber Selector Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setFilterBarberId("all")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border shrink-0 transition ${
                  filterBarberId === "all"
                    ? "bg-[#D97706] border-[#D97706] text-white"
                    : "bg-[#27272A] border-zinc-800 text-zinc-300 hover:border-zinc-600"
                }`}
              >
                Todos os Barbeiros ({appointments.length})
              </button>
              {barbers.map((b) => {
                const count = appointments.filter((a) => a.barber.id === b.id).length;
                const active = filterBarberId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setFilterBarberId(b.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border shrink-0 flex items-center gap-2 transition ${
                      active
                        ? "bg-[#D97706]/20 border-[#D97706] text-[#F4F4F5] font-semibold"
                        : "bg-[#27272A] border-zinc-800 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    {b.photoUrl ? (
                      <img
                        src={b.photoUrl}
                        alt={b.name}
                        className="w-5 h-5 rounded-full object-cover"
                      />
                    ) : (
                      <span className="w-5 h-5 rounded-full bg-[#121212] text-[10px] text-[#D97706] flex items-center justify-center font-bold">
                        {getInitials(b.name)}
                      </span>
                    )}
                    <span>{b.name}</span>
                    {(filterBarberId === "all" || active) && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#121212] text-[10px] text-[#D97706] font-bold">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Appointments Grouped by Barber */}
            <div
              className={`grid gap-5 ${
                filterBarberId === "all"
                  ? "grid-cols-1 lg:grid-cols-2"
                  : "grid-cols-1"
              }`}
            >
              {groupedByBarber.map(({ barber, items }) => {
                const activeItems = items.filter((a) => a.status === "CONFIRMED");
                const completedItems = items.filter((a) => a.status === "COMPLETED");
                const canceledItems = items.filter((a) => a.status === "CANCELED");

                return (
                <div
                  key={barber.id}
                  className="bg-[#27272A] border border-zinc-800 rounded-2xl overflow-hidden flex flex-col"
                >
                  {/* Barber Column Header */}
                  <div className="px-4 py-3.5 bg-[#1C1C1F] border-b border-zinc-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {barber.photoUrl ? (
                        <img
                          src={barber.photoUrl}
                          alt={barber.name}
                          className="w-10 h-10 rounded-full object-cover border-2 border-[#D97706]/70 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#D97706]/30 to-[#121212] border border-[#D97706]/60 flex items-center justify-center font-serif font-bold text-sm text-[#D97706] shrink-0">
                          {getInitials(barber.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm sm:text-base text-[#F4F4F5] truncate">
                          {barber.name}
                        </h3>
                        {barber.specialty && (
                          <p className="text-[11px] text-zinc-400 truncate">
                            {barber.specialty}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {activeItems.length > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-[#D97706]/50 text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-[#D97706]" />
                          {activeItems.length} pendente{activeItems.length > 1 ? "s" : ""}
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-full bg-[#121212] border border-zinc-800 text-xs font-semibold text-zinc-300">
                        {items.length} total
                      </span>
                    </div>
                  </div>

                  {/* Barber Appointments separated by status */}
                  <div className="p-3.5 space-y-4 flex-1">
                    {items.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-500">
                        Nenhum agendamento para {barber.name} neste filtro.
                      </div>
                    ) : (
                      <>
                        {/* 1. AGENDAMENTOS ATIVOS (NÃO FINALIZADOS) */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] uppercase tracking-wider font-bold text-[#D97706] flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" />
                              Agendamentos Ativos ({activeItems.length})
                            </span>
                          </div>

                          {activeItems.length === 0 ? (
                            <p className="text-xs text-zinc-500 bg-[#121212]/60 border border-zinc-800/80 rounded-xl px-3 py-2.5">
                              Nenhum serviço pendente de finalização.
                            </p>
                          ) : (
                            activeItems.map((appt) => (
                              <div
                                key={appt.id}
                                className="bg-[#121212] border border-amber-500/35 border-l-4 border-l-[#D97706] rounded-xl p-3.5 space-y-2.5"
                              >
                                {/* Pending alert banner */}
                                <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-[#D97706]/30 text-[11px] text-amber-200 flex items-center gap-1.5">
                                  <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                  <span>
                                    Serviço ainda não finalizado — clique em{" "}
                                    <strong>Concluir</strong> após o atendimento.
                                  </span>
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs sm:text-sm font-bold text-[#D97706]">
                                        {formatDateBR(appt.date)} • {appt.startTime}–
                                        {appt.endTime}
                                      </span>
                                      <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-500/15 text-amber-300">
                                        Confirmado
                                      </span>
                                    </div>
                                    <p className="font-semibold text-sm text-[#F4F4F5]">
                                      {appt.customerName}{" "}
                                      <span className="text-xs font-normal text-zinc-400">
                                        ({formatPhoneBR(appt.customerPhone)})
                                      </span>
                                    </p>
                                    <p className="text-xs text-zinc-300">
                                      {appt.services.map((s) => s.serviceName).join(" + ")} •{" "}
                                      <strong className="text-[#D97706]">
                                        {formatPrice(appt.totalPriceCents)}
                                      </strong>
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {(() => {
                                      const nowBr = new Date();
                                      const todayStr = new Intl.DateTimeFormat("en-CA", {
                                        timeZone: "America/Sao_Paulo",
                                        year: "numeric",
                                        month: "2-digit",
                                        day: "2-digit",
                                      }).format(nowBr);
                                      const nowParts = new Intl.DateTimeFormat("en-GB", {
                                        timeZone: "America/Sao_Paulo",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                        hour12: false,
                                      }).formatToParts(nowBr);
                                      const nowMins =
                                        Number(nowParts.find((p) => p.type === "hour")?.value || 0) * 60 +
                                        Number(nowParts.find((p) => p.type === "minute")?.value || 0);
                                      const [sh, sm] = appt.startTime.split(":").map(Number);
                                      const apptMins = sh * 60 + sm;
                                      const isFutureAppt =
                                        appt.date > todayStr ||
                                        (appt.date === todayStr && apptMins > nowMins);

                                      return isFutureAppt ? (
                                        <span
                                          title="Só é possível concluir na data e horário marcados"
                                          className="px-2.5 py-1.5 rounded-lg bg-zinc-800/80 border border-zinc-700 text-zinc-400 text-xs font-medium flex items-center gap-1 cursor-not-allowed"
                                        >
                                          <Clock className="w-3.5 h-3.5" />
                                          Aguardando horário
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateAppointmentStatus(appt.id, "COMPLETED")
                                          }
                                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          Concluir
                                        </button>
                                      );
                                    })()}
                                    {confirmCancelApptId === appt.id ? (
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateAppointmentStatus(appt.id, "CANCELED")
                                          }
                                          className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition"
                                        >
                                          Confirmar?
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmCancelApptId(null)}
                                          className="px-2 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium transition"
                                        >
                                          Não
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmCancelApptId(appt.id)}
                                        className="px-2.5 py-1.5 rounded-lg bg-red-600/15 hover:bg-red-600/25 border border-red-500/40 text-red-300 text-xs font-semibold flex items-center gap-1"
                                      >
                                        <XCircle className="w-3.5 h-3.5" />
                                        Cancelar
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>

                        {/* 2. CONCLUÍDOS */}
                        {completedItems.length > 0 && (
                          <div className="pt-3 border-t border-zinc-800 space-y-2">
                            <span className="text-[11px] uppercase tracking-wider font-bold text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Concluídos ({completedItems.length})
                            </span>
                            {completedItems.map((appt) => (
                              <div
                                key={appt.id}
                                className="bg-[#121212]/80 border border-emerald-500/20 rounded-xl p-3 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-xs font-semibold text-zinc-200">
                                    {formatDateBR(appt.date)} • {appt.startTime}–
                                    {appt.endTime}
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-emerald-500/15 text-emerald-300">
                                    Concluído
                                  </span>
                                </div>
                                <p className="text-sm font-medium text-zinc-200">
                                  {appt.customerName}{" "}
                                  <span className="text-xs font-normal text-zinc-500">
                                    ({formatPhoneBR(appt.customerPhone)})
                                  </span>
                                </p>
                                <p className="text-xs text-zinc-400">
                                  {appt.services.map((s) => s.serviceName).join(" + ")} •{" "}
                                  <strong className="text-emerald-400">
                                    {formatPrice(appt.totalPriceCents)}
                                  </strong>
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* 3. CANCELADOS */}
                        {canceledItems.length > 0 && (
                          <div className="pt-3 border-t border-zinc-800 space-y-2">
                            <span className="text-[11px] uppercase tracking-wider font-bold text-red-400 flex items-center gap-1.5">
                              <XCircle className="w-3.5 h-3.5" />
                              Cancelados ({canceledItems.length})
                            </span>
                            {canceledItems.map((appt) => (
                              <div
                                key={appt.id}
                                className="bg-[#121212]/50 border border-red-500/20 rounded-xl p-3 space-y-1 opacity-70"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-xs font-semibold text-zinc-400 line-through">
                                    {formatDateBR(appt.date)} • {appt.startTime}–
                                    {appt.endTime}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-red-500/15 text-red-300">
                                      Cancelado
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateAppointmentStatus(appt.id, "CONFIRMED")
                                      }
                                      className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-amber-300 font-semibold transition"
                                    >
                                      Desfazer
                                    </button>
                                  </div>
                                </div>
                                <p className="text-sm font-medium text-zinc-400">
                                  {appt.customerName}{" "}
                                  <span className="text-xs font-normal text-zinc-500">
                                    ({formatPhoneBR(appt.customerPhone)})
                                  </span>
                                </p>
                                <p className="text-xs text-zinc-500">
                                  {appt.services.map((s) => s.serviceName).join(" + ")} •{" "}
                                  {formatPrice(appt.totalPriceCents)}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SERVICES TAB */}
        {tab === "services" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-bold">Catálogo de Serviços</h2>
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById("new-service-form")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Novo serviço
                </button>
              </div>
              {services.some((x) => x.isExample && !x.active) && (
                <p className="text-xs text-amber-200 bg-amber-950/40 border border-amber-500/30 rounded-xl px-3 py-2">
                  Serviços marcados como exemplo não aparecem na página pública.
                  Edite e ative os que quiser publicar, ou exclua e cadastre os seus.
                </p>
              )}
              {services.map((svc) => {
                const isEditing = editingSvcId === svc.id;
                if (isEditing) {
                  return (
                    <form
                      key={svc.id}
                      onSubmit={(e) => handleSaveServiceEdit(e, svc.id)}
                      className="bg-[#27272A] border border-[#D97706] rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#D97706]">
                          Editando Serviço
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingSvcId(null)}
                          className="text-zinc-400 hover:text-zinc-200"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        value={editSvcForm.name}
                        onChange={(e) =>
                          setEditSvcForm({ ...editSvcForm, name: e.target.value })
                        }
                        placeholder="Nome do serviço"
                        className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                      />
                      <textarea
                        rows={2}
                        value={editSvcForm.description}
                        onChange={(e) =>
                          setEditSvcForm({ ...editSvcForm, description: e.target.value })
                        }
                        placeholder="Descrição"
                        className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                      />
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="text-[11px] text-zinc-400">Preço (R$)</label>
                          <input
                            type="text"
                            required
                            value={editSvcForm.priceReais}
                            onChange={(e) =>
                              setEditSvcForm({
                                ...editSvcForm,
                                priceReais: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-zinc-400">Custo Insumos (R$)</label>
                          <input
                            type="text"
                            value={editSvcForm.costReais}
                            onChange={(e) =>
                              setEditSvcForm({
                                ...editSvcForm,
                                costReais: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-zinc-400">Duração (minutos)</label>
                          <select
                            value={editSvcForm.durationMin}
                            onChange={(e) =>
                              setEditSvcForm({
                                ...editSvcForm,
                                durationMin: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                          >
                            {DURATION_OPTIONS.map((min) => (
                              <option key={min} value={min}>
                                {min} min
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" />
                          Salvar Alterações
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSvcId(null)}
                          className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs"
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  );
                }

                const isConfirmingDelete = confirmDeleteSvcId === svc.id;
                const isDeleting = deletingSvcId === svc.id;

                return (
                  <div
                    key={svc.id}
                    className={`bg-[#27272A] border rounded-2xl p-4 space-y-3 ${
                      svc.active ? "border-zinc-800" : "border-amber-500/30 opacity-80"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <h3 className="font-semibold text-sm sm:text-base">
                            {svc.name}
                            {svc.isExample && (
                              <span className="ml-2 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-300 align-middle">
                                Exemplo
                              </span>
                            )}
                          </h3>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
                              svc.active
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                            }`}
                          >
                            {svc.active ? "Ativo" : "Pausado"}
                          </span>
                        </div>
                        {svc.description && (
                          <p className="text-xs text-zinc-400 mt-1">{svc.description}</p>
                        )}
                        <p className="text-xs mt-2">
                          <span className="font-bold text-[#D97706]">
                            {formatPrice(svc.priceCents)}
                          </span>{" "}
                          • {svc.durationMin} min
                          {svc.costCents > 0 && (
                            <span className="text-zinc-400">
                              {" "}
                              • Custo: {formatPrice(svc.costCents)}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-zinc-800/70 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditService(svc)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#121212] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#D97706]" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleServiceActive(svc)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
                            svc.active
                              ? "bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
                              : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                          }`}
                        >
                          {svc.active ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              Pausar
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              Reativar
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteSvcId(isConfirmingDelete ? null : svc.id)
                          }
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/35 text-red-300 text-xs font-semibold flex items-center gap-1.5 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Excluir
                        </button>
                      </div>
                    </div>

                    {isConfirmingDelete && (
                      <div className="pt-3 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <p className="text-red-300">
                          Deseja realmente excluir <strong>{svc.name}</strong>?
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteService(svc)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold transition"
                          >
                            {isDeleting ? "Excluindo..." : "Sim, excluir"}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteSvcId(null)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              id="new-service-form"
              onSubmit={handleAddService}
              className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3 h-fit"
            >
              <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#D97706]" />
                Novo Serviço
              </h3>
              <input
                type="text"
                required
                placeholder="Nome do serviço"
                value={newSvc.name}
                onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Descrição curta"
                value={newSvc.description}
                onChange={(e) =>
                  setNewSvc({ ...newSvc, description: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-zinc-400">Preço (R$)</label>
                  <input
                    type="text"
                    required
                    value={newSvc.priceReais}
                    onChange={(e) =>
                      setNewSvc({ ...newSvc, priceReais: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400" title="Custo de insumos por atendimento (opcional, para calcular lucro)">Custo insumos (R$, opcional)</label>
                  <input
                    type="text"
                    value={newSvc.costReais}
                    onChange={(e) =>
                      setNewSvc({ ...newSvc, costReais: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400">Duração (minutos)</label>
                  <select
                    value={newSvc.durationMin}
                    onChange={(e) =>
                      setNewSvc({ ...newSvc, durationMin: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                  >
                    {DURATION_OPTIONS.map((min) => (
                      <option key={min} value={min}>
                        {min} min
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold transition"
              >
                Adicionar Serviço
              </button>
            </form>
          </div>
        )}

        {/* BARBERS & BLOCKS TAB */}
        {tab === "barbers" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-serif text-xl font-bold">Equipe de Barbeiros</h2>
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById("new-barber-form")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Novo barbeiro
                  </button>
                </div>
                {barbers.some((x) => x.isExample && !x.active) && (
                  <p className="text-xs text-amber-200 bg-amber-950/40 border border-amber-500/30 rounded-xl px-3 py-2">
                    Barbeiro de exemplo não aparece na página pública. Ative se
                    for atender, ou exclua e cadastre sua equipe.
                  </p>
                )}
                {barbers.map((b) => {
                  const isEditing = editingBarberId === b.id;
                  if (isEditing) {
                    return (
                      <form
                        key={b.id}
                        onSubmit={(e) => handleSaveBarberEdit(e, b.id)}
                        className="bg-[#27272A] border border-[#D97706] rounded-2xl p-5 space-y-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#D97706]">
                            Editando Profissional
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingBarberId(null)}
                            className="text-zinc-400 hover:text-zinc-200"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Photo preview + upload */}
                        <div className="flex items-center gap-4 p-3 rounded-xl bg-[#121212] border border-zinc-800">
                          {editBarberForm.photoUrl ? (
                            <img
                              src={editBarberForm.photoUrl}
                              alt={editBarberForm.name}
                              className="w-16 h-16 rounded-full object-cover border-2 border-[#D97706]"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-full bg-[#27272A] border border-zinc-700 flex items-center justify-center font-serif font-bold text-lg text-[#D97706]">
                              {getInitials(editBarberForm.name || "B")}
                            </div>
                          )}
                          <div className="flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition">
                                <Upload className="w-3.5 h-3.5" />
                                {uploading ? "Enviando..." : "Enviar Foto"}
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const url = await uploadImageFile(file);
                                    if (url) {
                                      setEditBarberForm((prev) => ({
                                        ...prev,
                                        photoUrl: url,
                                      }));
                                    }
                                  }}
                                />
                              </label>
                              {editBarberForm.photoUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditBarberForm((prev) => ({
                                      ...prev,
                                      photoUrl: "",
                                    }))
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-950/60 text-xs text-zinc-300 hover:text-red-300"
                                >
                                  Remover Foto
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              placeholder="Ou cole a URL da foto (opcional)"
                              value={editBarberForm.photoUrl}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  photoUrl: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#18181B] border border-zinc-700 text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[11px] text-zinc-400">Nome</label>
                            <input
                              type="text"
                              required
                              value={editBarberForm.name}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  name: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-zinc-400">Especialidade</label>
                            <input
                              type="text"
                              value={editBarberForm.specialty}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  specialty: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-zinc-400" title="Percentual do serviço pago ao profissional (opcional)">Comissão (% opcional)</label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={editBarberForm.commissionPct}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  commissionPct: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] text-zinc-400">Descrição / Bio</label>
                          <textarea
                            rows={2}
                            value={editBarberForm.bio}
                            onChange={(e) =>
                              setEditBarberForm({
                                ...editBarberForm,
                                bio: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] text-zinc-400">Dias de trabalho</label>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {WEEKDAY_LABELS.map((label, dow) => {
                              const active = editBarberForm.workDays.includes(dow);
                              return (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={() =>
                                    setEditBarberForm({
                                      ...editBarberForm,
                                      workDays: active
                                        ? editBarberForm.workDays.filter((d) => d !== dow)
                                        : [...editBarberForm.workDays, dow].sort(),
                                    })
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${active ? "bg-[#D97706] border-[#D97706] text-white" : "bg-[#121212] border-zinc-700 text-zinc-400"}`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="text-[11px] text-zinc-400">Início Turno</label>
                            <input
                              type="time"
                              required
                              value={editBarberForm.workStart}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  workStart: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-zinc-400">Fim Turno</label>
                            <input
                              type="time"
                              required
                              value={editBarberForm.workEnd}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  workEnd: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-zinc-400">Início Pausa</label>
                            <input
                              type="time"
                              value={editBarberForm.breakStart}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  breakStart: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-zinc-400">Fim Pausa</label>
                            <input
                              type="time"
                              value={editBarberForm.breakEnd}
                              onChange={(e) =>
                                setEditBarberForm({
                                  ...editBarberForm,
                                  breakEnd: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Save className="w-3.5 h-3.5" />
                            Salvar Profissional
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingBarberId(null)}
                            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs"
                          >
                            Cancelar
                          </button>
                        </div>
                      </form>
                    );
                  }

                  const isConfirmingDelete = confirmDeleteBarberId === b.id;
                  const isDeleting = deletingBarberId === b.id;
                  const isPausing = pauseBarberId === b.id;
                  const barberPauses = blocks.filter((bl) => bl.barberId === b.id);

                  return (
                    <div
                      key={b.id}
                      className={`bg-[#27272A] border rounded-2xl p-4 space-y-3 ${
                        b.active ? "border-zinc-800" : "border-amber-500/30 opacity-80"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          {b.photoUrl ? (
                            <img
                              src={b.photoUrl}
                              alt={b.name}
                              className="w-14 h-14 rounded-full object-cover border-2 border-[#D97706]/70 shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#D97706]/30 to-[#121212] border border-[#D97706]/60 flex items-center justify-center font-serif font-bold text-base text-[#D97706] shrink-0">
                              {getInitials(b.name)}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <h3 className="font-semibold text-base">
                                {b.name}
                                {b.isExample && (
                                  <span className="ml-2 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-300 align-middle">
                                    Exemplo
                                  </span>
                                )}
                              </h3>
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                  b.active
                                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                    : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                }`}
                              >
                                {b.active ? "Ativo" : "Inativo"}
                              </span>
                            </div>
                            {b.specialty && (
                              <p className="text-xs text-[#D97706] mt-0.5">{b.specialty}</p>
                            )}
                            {b.bio && (
                              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{b.bio}</p>
                            )}
                            <p className="text-xs text-zinc-300 mt-2 flex items-center gap-1.5 flex-wrap">
                              <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                              <span>Turno {b.workStart}–{b.workEnd}</span>
                              {b.breakStart && b.breakEnd && (
                                <span>• Pausa {b.breakStart}–{b.breakEnd}</span>
                              )}
                              <span className="text-emerald-400 font-medium">
                                • Comissão {b.commissionPct || 0}%
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-zinc-800/70 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditBarber(b)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#121212] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#D97706]" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => openBarberPause(b)}
                            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
                              isPausing
                                ? "bg-[#D97706]/25 border-[#D97706] text-amber-200"
                                : "bg-sky-500/10 hover:bg-sky-500/20 border-sky-500/35 text-sky-300"
                            }`}
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            Pausa / Ausência
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBarberActive(b)}
                            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
                              b.active
                                ? "bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
                                : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                            }`}
                          >
                            {b.active ? (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                Desativar
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                Reativar
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPauseBarberId(null);
                              setConfirmDeleteBarberId(
                                isConfirmingDelete ? null : b.id
                              );
                            }}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/35 text-red-300 text-xs font-semibold flex items-center gap-1.5 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir
                          </button>
                        </div>
                      </div>

                      {/* Pausas / ausências registradas para este barbeiro */}
                      {barberPauses.length > 0 && (
                        <div className="pt-2.5 border-t border-zinc-800/80 space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                            Pausas / Ausências agendadas
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {barberPauses.map((bl) => (
                              <span
                                key={bl.id}
                                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-sky-950/50 border border-sky-500/30 text-xs text-sky-200"
                              >
                                <span>
                                  {formatDateBR(bl.date)} • {bl.startTime}–{bl.endTime}
                                  {bl.reason ? ` (${bl.reason})` : ""}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBlock(bl.id)}
                                  title="Remover pausa"
                                  aria-label="Remover pausa"
                                  className="text-sky-300 hover:text-red-300 transition"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Formulário rápido de Pausa / Ausência */}
                      {isPausing && (
                        <form
                          onSubmit={(e) => handleSaveBarberPause(e, b.id)}
                          className="pt-3 border-t border-zinc-800 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-sky-300">
                              Registrar pausa / ausência para {b.name}
                            </p>
                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() =>
                                  setPauseBarberForm((prev) => ({
                                    ...prev,
                                    startTime: b.workStart || "09:00",
                                    endTime: b.workEnd || "19:00",
                                  }))
                                }
                                className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                              >
                                Dia inteiro
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPauseBarberForm((prev) => ({
                                    ...prev,
                                    startTime: b.workStart || "09:00",
                                    endTime: "12:00",
                                  }))
                                }
                                className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                              >
                                Manhã
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPauseBarberForm((prev) => ({
                                    ...prev,
                                    startTime: "13:00",
                                    endTime: b.workEnd || "19:00",
                                  }))
                                }
                                className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                              >
                                Tarde
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="text-[11px] text-zinc-400">Data *</label>
                              <input
                                type="date"
                                required
                                value={pauseBarberForm.date}
                                onChange={(e) =>
                                  setPauseBarberForm((prev) => ({
                                    ...prev,
                                    date: e.target.value,
                                  }))
                                }
                                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-zinc-400">Início *</label>
                              <input
                                type="time"
                                required
                                value={pauseBarberForm.startTime}
                                onChange={(e) =>
                                  setPauseBarberForm((prev) => ({
                                    ...prev,
                                    startTime: e.target.value,
                                  }))
                                }
                                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-zinc-400">Fim *</label>
                              <input
                                type="time"
                                required
                                value={pauseBarberForm.endTime}
                                onChange={(e) =>
                                  setPauseBarberForm((prev) => ({
                                    ...prev,
                                    endTime: e.target.value,
                                  }))
                                }
                                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-zinc-400">Motivo</label>
                              <input
                                type="text"
                                placeholder="Ex: Folga, Consulta..."
                                value={pauseBarberForm.reason}
                                onChange={(e) =>
                                  setPauseBarberForm((prev) => ({
                                    ...prev,
                                    reason: e.target.value,
                                  }))
                                }
                                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              disabled={savingBarberPause}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white text-xs font-semibold transition"
                            >
                              {savingBarberPause ? "Salvando..." : "Salvar Pausa"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPauseBarberId(null)}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs transition"
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Confirmação de exclusão em 2 passos */}
                      {isConfirmingDelete && (
                        <div className="pt-3 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <p className="text-red-300">
                            Deseja realmente excluir <strong>{b.name}</strong>?
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteBarber(b)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold transition"
                            >
                              {isDeleting ? "Excluindo..." : "Sim, excluir"}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteBarberId(null)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                id="new-barber-form"
                onSubmit={handleAddBarber}
                className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3 h-fit"
              >
                <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#D97706]" />
                  Novo Profissional
                </h3>

                <div className="flex items-center gap-3">
                  {newBarber.photoUrl ? (
                    <img
                      src={newBarber.photoUrl}
                      alt="Prévia"
                      className="w-12 h-12 rounded-full object-cover border border-[#D97706]"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#121212] border border-zinc-700 flex items-center justify-center text-zinc-500">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}
                  <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#D97706]" />
                    {uploading ? "Enviando..." : "Foto do Barbeiro"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadImageFile(file);
                        if (url) setNewBarber((prev) => ({ ...prev, photoUrl: url }));
                      }}
                    />
                  </label>
                </div>

                <input
                  type="text"
                  required
                  placeholder="Nome completo"
                  value={newBarber.name}
                  onChange={(e) =>
                    setNewBarber({ ...newBarber, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
                <input
                  type="text"
                  placeholder="Especialidade"
                  value={newBarber.specialty}
                  onChange={(e) =>
                    setNewBarber({ ...newBarber, specialty: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
                <div>
                  <label className="text-[11px] text-zinc-400" title="Percentual do serviço pago ao profissional (opcional)">Comissão (% opcional)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newBarber.commissionPct}
                    onChange={(e) =>
                      setNewBarber({ ...newBarber, commissionPct: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Descrição / Bio"
                  value={newBarber.bio}
                  onChange={(e) =>
                    setNewBarber({ ...newBarber, bio: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
                <div>
                  <label className="text-[11px] text-zinc-400">Dias de trabalho</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {WEEKDAY_LABELS.map((label, dow) => {
                      const active = newBarber.workDays.includes(dow);
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() =>
                            setNewBarber({
                              ...newBarber,
                              workDays: active
                                ? newBarber.workDays.filter((d) => d !== dow)
                                : [...newBarber.workDays, dow].sort(),
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${active ? "bg-[#D97706] border-[#D97706] text-white" : "bg-[#121212] border-zinc-700 text-zinc-400"}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Início Turno</label>
                    <input
                      type="time"
                      value={newBarber.workStart}
                      onChange={(e) =>
                        setNewBarber({ ...newBarber, workStart: e.target.value })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Fim Turno</label>
                    <input
                      type="time"
                      value={newBarber.workEnd}
                      onChange={(e) =>
                        setNewBarber({ ...newBarber, workEnd: e.target.value })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Início Pausa</label>
                    <input
                      type="time"
                      value={newBarber.breakStart}
                      onChange={(e) =>
                        setNewBarber({ ...newBarber, breakStart: e.target.value })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Fim Pausa</label>
                    <input
                      type="time"
                      value={newBarber.breakEnd}
                      onChange={(e) =>
                        setNewBarber({ ...newBarber, breakEnd: e.target.value })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold transition"
                >
                  Cadastrar Barbeiro
                </button>
              </form>
            </div>

            {/* Blocks section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4 border-t border-zinc-800">
              <div className="lg:col-span-2 space-y-3">
                <h2 className="font-serif text-xl font-bold">
                  Bloqueios Pontuais / Folgas
                </h2>
                {blocks.length === 0 ? (
                  <p className="text-sm text-zinc-400 bg-[#27272A]/60 border border-zinc-800 rounded-2xl p-6">
                    Nenhum bloqueio cadastrado.
                  </p>
                ) : (
                  blocks.map((blk) => (
                    <div
                      key={blk.id}
                      className="bg-[#27272A] border border-zinc-800 rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="text-sm">
                        <p className="font-semibold">{blk.barber.name}</p>
                        <p className="text-xs text-[#D97706]">
                          {formatDateBR(blk.date)} • {blk.startTime} às {blk.endTime}
                        </p>
                        {blk.reason && (
                          <p className="text-xs text-zinc-400 mt-0.5">{blk.reason}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(blk.id)}
                        className="p-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAddBlock}
                className="bg-[#27272A] border border-zinc-800 rounded-2xl p-5 space-y-3 h-fit"
              >
                <h3 className="font-serif text-lg font-bold">Bloquear Horário</h3>
                <select
                  required
                  value={newBlock.barberId}
                  onChange={(e) =>
                    setNewBlock({ ...newBlock, barberId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                >
                  {barbers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={newBlock.date}
                  onChange={(e) =>
                    setNewBlock({ ...newBlock, date: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    required
                    value={newBlock.startTime}
                    onChange={(e) =>
                      setNewBlock({ ...newBlock, startTime: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                  />
                  <input
                    type="time"
                    required
                    value={newBlock.endTime}
                    onChange={(e) =>
                      setNewBlock({ ...newBlock, endTime: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-xs"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Motivo (ex: Consulta médica, Folga)"
                  value={newBlock.reason}
                  onChange={(e) =>
                    setNewBlock({ ...newBlock, reason: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold"
                >
                  Criar Bloqueio
                </button>
              </form>
            </div>
          </div>
        )}

        {/* CONFIG TAB */}
        {tab === "config" && config && (
          <div className="max-w-3xl space-y-6">
          <form
            onSubmit={handleSaveConfig}
            className="bg-[#27272A] border border-zinc-800 rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold">
                Configurações da Barbearia
              </h2>
            </div>

            {/* Logo Upload Section */}
            <div className="p-4 rounded-xl bg-[#121212] border border-zinc-800 space-y-3">
              <label className="block text-xs uppercase tracking-wider text-zinc-300 font-semibold">
                Logo do Estabelecimento
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {config.logoUrl ? (
                  <img
                    src={config.logoUrl}
                    alt="Logo da barbearia"
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-[#D97706] bg-[#18181B]"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#D97706] to-[#92400E] flex items-center justify-center shadow-lg">
                    <Flame className="w-9 h-9 text-white" />
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition">
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? "Enviando..." : "Alterar Logo (Upload)"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadImageFile(file);
                          if (url) {
                            setConfig({ ...config, logoUrl: url });
                          }
                        }}
                      />
                    </label>
                    {config.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setConfig({ ...config, logoUrl: null })}
                        className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-red-950/60 text-xs text-zinc-300 hover:text-red-300 transition"
                      >
                        Remover Logo
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Ou cole a URL da logo (ex: https://...)"
                    value={config.logoUrl || ""}
                    onChange={(e) =>
                      setConfig({ ...config, logoUrl: e.target.value || null })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#18181B] border border-zinc-700 text-xs"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Clique em &quot;Salvar Configurações&quot; abaixo após alterar a logo.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nome</label>
                <input
                  type="text"
                  value={config.name}
                  onChange={(e) => setConfig({ ...config, name: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Slogan</label>
                <input
                  type="text"
                  value={config.slogan}
                  onChange={(e) => setConfig({ ...config, slogan: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Endereço Completo (enviado no WhatsApp)
              </label>
              <input
                type="text"
                value={config.address}
                onChange={(e) => setConfig({ ...config, address: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  WhatsApp da Barbearia (com DDI 55)
                </label>
                <input
                  type="text"
                  value={config.whatsappNumber}
                  onChange={(e) =>
                    setConfig({ ...config, whatsappNumber: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Antecedência mínima para cancelamento (horas)
                </label>
                <input
                  type="number"
                  min={0}
                  value={config.cancelNoticeHours}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      cancelNoticeHours: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Mensagem de Saudação Automática (use{" "}
                <code className="text-[#D97706]">{"{{LINK}}"}</code> para o link de
                agendamento)
              </label>
              <textarea
                rows={5}
                value={config.welcomeMessage}
                onChange={(e) =>
                  setConfig({ ...config, welcomeMessage: e.target.value })
                }
                className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
              />
            </div>

            {/* Horários de funcionamento */}
            <div className="border-t border-zinc-800 pt-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Horários de funcionamento
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Dias e horários em que a barbearia abre. Isso aparece na
                  página pública e limita os horários oferecidos ao cliente.
                  Clique em Salvar Configurações para aplicar.
                </p>
              </div>
              <div className="space-y-2">
                {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                  const day = config.openingHours?.[String(dow)] || {
                    label: WEEKDAY_LABELS[dow],
                    closed: dow === 0,
                    open: "09:00",
                    close: "19:00",
                  };
                  const update = (patch: Partial<typeof day>) =>
                    setConfig({
                      ...config,
                      openingHours: {
                        ...config.openingHours,
                        [String(dow)]: { ...day, ...patch },
                      },
                    });
                  return (
                    <div
                      key={dow}
                      className="flex flex-wrap items-center gap-2 rounded-xl bg-[#121212] border border-zinc-800 px-3 py-2"
                    >
                      <span className="w-24 text-sm font-semibold">
                        {day.label || WEEKDAY_LABELS[dow]}
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300">
                        <input
                          type="checkbox"
                          checked={!day.closed}
                          onChange={(e) => update({ closed: !e.target.checked })}
                          className="h-4 w-4 accent-[#D97706]"
                        />
                        Aberto
                      </label>
                      <input
                        type="time"
                        aria-label={`Abertura ${day.label}`}
                        disabled={day.closed}
                        value={day.open}
                        onChange={(e) => update({ open: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg bg-[#1C1C1F] border border-zinc-700 text-xs disabled:opacity-40"
                      />
                      <span className="text-zinc-500 text-xs">às</span>
                      <input
                        type="time"
                        aria-label={`Fechamento ${day.label}`}
                        disabled={day.closed}
                        value={day.close}
                        onChange={(e) => update({ close: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg bg-[#1C1C1F] border border-zinc-700 text-xs disabled:opacity-40"
                      />
                      {day.closed && (
                        <span className="text-xs text-zinc-500">Fechado</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Feriados e Datas Fechadas */}
            <div className="border-t border-zinc-800 pt-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Feriados e Datas Fechadas
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Natal (25/12) e Ano Novo (01/01) já ficam fechados automaticamente.
                  Adicione abaixo outros feriados, recessos ou folgas da barbearia.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="date"
                  aria-label="Data fechada"
                  value={newClosedDate}
                  onChange={(e) => setNewClosedDate(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
                <input
                  type="text"
                  aria-label="Motivo da data fechada"
                  placeholder="Motivo (ex: Feriado municipal, Recesso)"
                  value={newClosedReason}
                  onChange={(e) => setNewClosedReason(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!/^\d{4}-\d{2}-\d{2}$/.test(newClosedDate)) {
                      showToast("Selecione uma data válida para fechar.", "err");
                      return;
                    }
                    const current = config.closedDates || [];
                    if (current.some((c) => c.date === newClosedDate)) {
                      showToast("Esta data já está na lista de datas fechadas.", "err");
                      return;
                    }
                    const next = [
                      ...current,
                      {
                        date: newClosedDate,
                        reason: newClosedReason.trim() || "Data fechada pela barbearia",
                      },
                    ].sort((a, b) => a.date.localeCompare(b.date));
                    setConfig({ ...config, closedDates: next });
                    setNewClosedDate("");
                    setNewClosedReason("");
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-white transition"
                >
                  + Adicionar Data Fechada
                </button>
              </div>

              {(config.closedDates || []).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {(config.closedDates || []).map((item) => (
                    <span
                      key={item.date}
                      className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200"
                    >
                      <strong>
                        {item.date.split("-").reverse().join("/")}
                      </strong>
                      {item.reason ? ` — ${item.reason}` : ""}
                      <button
                        type="button"
                        onClick={() =>
                          setConfig({
                            ...config,
                            closedDates: (config.closedDates || []).filter(
                              (c) => c.date !== item.date
                            ),
                          })
                        }
                        aria-label={`Remover data fechada ${item.date}`}
                        className="text-amber-300 hover:text-red-300 font-bold ml-1"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Conexão do WhatsApp da Barbearia */}
            <div className="border-t border-zinc-800 pt-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">
                  WhatsApp da Barbearia
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Conecte o WhatsApp da sua barbearia via QR Code para enviar confirmações e responder clientes automaticamente.
                </p>
              </div>

              <EvolutionConnectCard slug={config.slug} />
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm flex items-center gap-2 transition"
            >
              <Save className="w-4 h-4" />
              Salvar Configurações
            </button>
          </form>

          {/* Change Admin Password Card */}
          <form
            onSubmit={handleChangePassword}
            className="bg-[#27272A] border border-zinc-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-[#D97706]" />
              <div>
                <h3 className="font-serif text-lg font-bold">
                  Alterar Senha do Painel Administrativo
                </h3>
                <p className="text-xs text-zinc-400">
                  Troque a senha padrão para proteger o acesso ao painel ({user.email}).
                </p>
              </div>
            </div>

            {pwdFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  pwdFeedback.type === "ok"
                    ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
                    : "bg-red-950/50 border-red-500/40 text-red-200"
                }`}
              >
                {pwdFeedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Senha Atual
                </label>
                <input
                  type="password"
                  required
                  value={pwdForm.currentPassword}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, currentPassword: e.target.value })
                  }
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Nova Senha (mín. 12 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  value={pwdForm.newPassword}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, newPassword: e.target.value })
                  }
                  placeholder="Mínimo 12 caracteres (letras e números)"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Confirmar Nova Senha
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  value={pwdForm.confirmPassword}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
                  }
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#121212] border border-zinc-700 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={pwdLoading}
              className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white font-semibold text-sm flex items-center gap-2 transition"
            >
              <Lock className="w-4 h-4" />
              {pwdLoading ? "Alterando..." : "Atualizar Senha"}
            </button>
          </form>
          </div>
        )}

        {/* WHATSAPP LOGS TAB */}
        {tab === "whatsapp" && (() => {
          const filteredLogs = logs.filter((l) =>
            waLogFilter === "ALL" ? true : l.direction === waLogFilter
          );

          function formatWaPhone(raw: string) {
            const digits = raw.replace(/\D/g, "");
            if (digits.length > 14) return `Grupo (${digits.slice(-6)})`;
            if (digits.length === 13 && digits.startsWith("55")) {
              return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
            }
            if (digits.length === 12 && digits.startsWith("55")) {
              return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
            }
            if (digits.length === 11) {
              return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
            }
            return raw;
          }

          function renderFormattedBody(text: string) {
            const parts = text.split(/(https?:\/\/[^\s]+)/g);
            return parts.map((part, idx) =>
              /^https?:\/\//.test(part) ? (
                <a
                  key={idx}
                  href={part}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#F59E0B] underline break-all hover:opacity-80"
                >
                  {part}
                </a>
              ) : (
                <span key={idx}>{part}</span>
              )
            );
          }

          return (
            <div className="space-y-4 overflow-x-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold">
                    Mensagens WhatsApp
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Histórico de mensagens recebidas e confirmações enviadas automaticamente.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={loadAllData}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Atualizar
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("config")}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition"
                  >
                    Configurar WhatsApp
                  </button>
                </div>
              </div>

              {/* Filtros rápidos */}
              {logs.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: "ALL" as const, label: `Todas (${logs.length})` },
                    {
                      id: "INBOUND" as const,
                      label: `Recebidas (${logs.filter((l) => l.direction === "INBOUND").length})`,
                    },
                    {
                      id: "OUTBOUND" as const,
                      label: `Enviadas (${logs.filter((l) => l.direction === "OUTBOUND").length})`,
                    },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setWaLogFilter(f.id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        waLogFilter === f.id
                          ? "bg-[#D97706]/20 border-[#D97706] text-amber-200"
                          : "bg-[#27272A] border-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {filteredLogs.length === 0 ? (
                <div className="bg-[#27272A]/60 border border-zinc-800 rounded-2xl p-10 text-center text-sm text-zinc-400">
                  {logs.length === 0
                    ? "Nenhuma mensagem registrada ainda. Conecte seu WhatsApp em Configurações para iniciar os envios automáticos."
                    : "Nenhuma mensagem encontrada para este filtro."}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLogs.map((log) => {
                    const isInbound = log.direction === "INBOUND";
                    const isFailed = log.status === "FAILED";
                    return (
                      <div
                        key={log.id}
                        className={`flex ${isInbound ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`w-full sm:max-w-[85%] rounded-2xl border p-4 space-y-2.5 overflow-hidden ${
                            isInbound
                              ? "bg-[#27272A] border-zinc-800 rounded-tl-sm"
                              : "bg-emerald-950/35 border-emerald-500/25 rounded-tr-sm"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-semibold ${
                                  isInbound
                                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                                    : isFailed
                                    ? "bg-red-500/15 text-red-300 border border-red-500/30"
                                    : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                }`}
                              >
                                {isInbound
                                  ? "Recebida"
                                  : isFailed
                                  ? "Falha no envio"
                                  : "Enviada"}
                              </span>
                              <span className="font-semibold text-zinc-100 truncate">
                                {formatWaPhone(log.phone)}
                              </span>
                            </div>
                            <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                              {new Date(log.createdAt).toLocaleString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>

                          <div className="text-sm leading-relaxed text-zinc-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere] bg-[#121212]/70 p-3.5 rounded-xl border border-zinc-800/80">
                            {renderFormattedBody(log.body)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </main>
    </div>
  );
}
