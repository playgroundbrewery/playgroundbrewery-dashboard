"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  ChevronDown,
  Plus,
  Trash2,
  AlertTriangle,
  Wheat,
  Factory,
  Warehouse,
  ClipboardList,
  RefreshCw,
  CheckCircle2,
  LogIn,
  LogOut,
  Lock,
  Eye,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Constants                                                            */
/* ------------------------------------------------------------------ */

const BEER_TYPES = ["IPA", "라거", "스타우트", "밀맥주", "페일에일"];
const BEER_COLOR = {
  IPA: "#C9852F",
  라거: "#D8B23A",
  스타우트: "#4A2E1E",
  밀맥주: "#E0C77A",
  페일에일: "#B8632C",
};
const PROCESS_STAGES = ["당화", "끓임", "발효", "숙성", "포장 대기"];
const POLL_INTERVAL_MS = 8000; // 사무실 공용 PC 여러 대가 함께 써도 무리 없는 주기
const SESSION_KEY = "brewery_session_v1";

let localIdCounter = 1;
const localId = () => `row-${Date.now()}-${localIdCounter++}`;

/* ------------------------------------------------------------------ */
/* API helpers                                                          */
/* ------------------------------------------------------------------ */

async function apiGet(url) {
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "요청에 실패했습니다.");
  return data;
}

async function apiPost(url, body, token) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || "요청에 실패했습니다.");
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                  */
/* ------------------------------------------------------------------ */

function Logo({ size = 40 }) {
  return (
    <img
      src="/logo.png"
      alt="Playground Brewery"
      style={{ width: size, height: size }}
      className="rounded-full shadow-sm"
    />
  );
}

function SectionHeading({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: "#0B5F5A" }}>
        <Icon size={20} color="#F2C686" />
      </div>
      <div>
        <h2 className="text-2xl tracking-wide" style={{ fontFamily: "'Bebas Neue', sans-serif", color: "#0B3B3B", letterSpacing: "0.03em" }}>
          {title}
        </h2>
        {subtitle && <p className="text-sm text-[#5B6B68]">{subtitle}</p>}
      </div>
    </div>
  );
}

function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="fixed bottom-6 right-6 z-50" style={{ animation: "fadeIn 0.2s ease-out" }}>
      <div className="flex items-center gap-2 bg-[#0B3B3B] text-[#F2E7CC] px-4 py-3 rounded-lg shadow-lg border border-[#0F5F5A] max-w-sm">
        <CheckCircle2 size={18} color="#F2C686" className="shrink-0" />
        <span className="text-sm">{message}</span>
      </div>
    </div>
  );
}

function DirtyBanner({ show, onSave, saving }) {
  if (!show) return null;
  return (
    <div className="flex items-center justify-between gap-3 bg-[#FFF4DA] border border-[#E8C87E] text-[#7A5B12] rounded-xl px-4 py-3 mb-4 text-sm">
      <span>저장되지 않은 변경사항이 있어요. 저장하기 전까지 다른 직원 화면에는 반영되지 않아요.</span>
      <button
        onClick={onSave}
        disabled={saving}
        className="shrink-0 bg-[#0B5F5A] text-white text-sm font-semibold px-4 py-1.5 rounded-lg hover:bg-[#0B3B3B] transition-colors disabled:opacity-50"
      >
        {saving ? "저장 중..." : "지금 저장"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Login modal                                                          */
/* ------------------------------------------------------------------ */

function LoginModal({ open, onClose, onLoggedIn, showToast }) {
  const [name, setName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiPost("/api/login", { name, passcode });
      localStorage.setItem(SESSION_KEY, JSON.stringify(data));
      onLoggedIn(data);
      showToast(`${data.name}님, 편집 모드로 전환되었어요.`);
      setName("");
      setPasscode("");
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-[#FEFBF3] rounded-2xl shadow-xl border border-[#E3D3AC] w-full max-w-sm p-6">
        <div className="flex items-center gap-2 mb-1">
          <Lock size={18} color="#0B5F5A" />
          <h3 className="text-lg font-bold text-[#0B3B3B]">편집 모드 로그인</h3>
        </div>
        <p className="text-xs text-[#6B7A76] mb-4">등록된 이름과 편집 코드를 입력하면 내용을 수정할 수 있어요.</p>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름"
            className="border border-[#D8C79E] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B5F5A]"
            required
          />
          <input
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="편집 코드"
            type="password"
            className="border border-[#D8C79E] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B5F5A]"
            required
          />
          {error && <p className="text-xs text-[#B23A2E]">{error}</p>}
          <div className="flex gap-2 mt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-lg border border-[#D8C79E] text-[#6B7A76] text-sm font-medium hover:bg-[#F3E7C9]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 rounded-lg bg-[#0B5F5A] text-white text-sm font-semibold hover:bg-[#0B3B3B] disabled:opacity-50"
            >
              {loading ? "확인 중..." : "로그인"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard tab                                                        */
/* ------------------------------------------------------------------ */

function TankCard({ tank, isEditor, onField, onCommit }) {
  const [editingBeer, setEditingBeer] = useState(false);

  const handleBeerChange = (newBeer) => {
    onCommit({ beer: newBeer, progress: 0, stage: "당화", daysLeft: 10 });
    setEditingBeer(false);
  };

  return (
    <div className="bg-[#FEFBF3] border border-[#E3D3AC] rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      <div className="px-4 py-3 flex items-center justify-between" style={{ backgroundColor: "#0B3B3B" }}>
        <span className="text-lg text-[#F2E7CC] tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
          TANK {String(tank.id).replace("T", "")}
        </span>
        <span className="text-xs font-semibold px-2 py-1 rounded-full" style={{ backgroundColor: BEER_COLOR[tank.beer] || "#999", color: "#fff" }}>
          {tank.beer}
        </span>
      </div>

      <div className="p-4 flex flex-col gap-3 grow">
        <div>
          <label className="text-xs text-[#6B7A76] font-medium mb-1 block">공정 단계</label>
          <div className="relative">
            <select
              value={tank.stage}
              disabled={!isEditor}
              onChange={(e) => onCommit({ stage: e.target.value })}
              className="w-full appearance-none bg-white border border-[#D8C79E] rounded-lg px-3 py-2 text-sm text-[#0B3B3B] font-medium focus:outline-none focus:ring-2 focus:ring-[#0B5F5A] disabled:bg-[#F3EEDF] disabled:text-[#8A9490]"
            >
              {PROCESS_STAGES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <ChevronDown size={16} className="absolute right-3 top-2.5 text-[#6B7A76] pointer-events-none" />
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-xs text-[#6B7A76] font-medium">진행률</label>
            <span className="text-xs font-semibold text-[#0B5F5A]">{tank.progress}%</span>
          </div>
          <div className="w-full h-2.5 bg-[#EFE3C6] rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${tank.progress}%`, backgroundColor: "#0B5F5A" }} />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={tank.progress}
            disabled={!isEditor}
            onChange={(e) => onField({ progress: Number(e.target.value) })}
            onMouseUp={onCommit ? () => onCommit({}) : undefined}
            onTouchEnd={onCommit ? () => onCommit({}) : undefined}
            className="w-full mt-2 accent-[#0B5F5A] disabled:opacity-50"
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="text-xs text-[#6B7A76] font-medium">예상 남은 기간</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              value={tank.daysLeft}
              disabled={!isEditor}
              onChange={(e) => onField({ daysLeft: Number(e.target.value) })}
              onBlur={() => onCommit({})}
              className="w-14 text-right border border-[#D8C79E] rounded-md px-2 py-1 text-sm text-[#0B3B3B] focus:outline-none focus:ring-2 focus:ring-[#0B5F5A] disabled:bg-[#F3EEDF] disabled:text-[#8A9490]"
            />
            <span className="text-xs text-[#6B7A76]">일</span>
          </div>
        </div>

        <div className="grow" />

        {!isEditor ? (
          <div className="w-full flex items-center justify-center gap-1.5 text-xs font-medium py-2 rounded-lg border border-[#D8C79E] text-[#8A9490]">
            <Eye size={13} />
            보기 전용
          </div>
        ) : editingBeer ? (
          <div className="border border-[#D8C79E] rounded-lg p-2 bg-[#FBF3E1]">
            <p className="text-xs text-[#6B7A76] mb-1">변경할 맥주 종류 선택</p>
            <div className="flex flex-wrap gap-1">
              {BEER_TYPES.map((b) => (
                <button
                  key={b}
                  onClick={() => handleBeerChange(b)}
                  className="text-xs px-2 py-1 rounded-md border border-[#0B5F5A]/30 hover:bg-[#0B5F5A] hover:text-white transition-colors"
                  style={{ color: b === tank.beer ? "#fff" : "#0B5F5A", backgroundColor: b === tank.beer ? "#0B5F5A" : "transparent" }}
                >
                  {b}
                </button>
              ))}
            </div>
            <button onClick={() => setEditingBeer(false)} className="text-xs text-[#8A7A55] mt-2 hover:underline">
              취소
            </button>
          </div>
        ) : (
          <button
            onClick={() => setEditingBeer(true)}
            className="w-full flex items-center justify-center gap-1.5 text-sm font-medium py-2 rounded-lg border border-[#0B5F5A] text-[#0B5F5A] hover:bg-[#0B5F5A] hover:text-white transition-colors"
          >
            <RefreshCw size={14} />
            생산 계획 변경
          </button>
        )}
      </div>
    </div>
  );
}

function DashboardTab({ tanks, isEditor, onFieldChange, onCommitTank }) {
  return (
    <div>
      <SectionHeading icon={Factory} title="양조 탱크 현황" subtitle="10개 탱크의 실시간 공정 상태를 확인하고 수정하세요" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {tanks.map((tank) => (
          <TankCard
            key={tank.id}
            tank={tank}
            isEditor={isEditor}
            onField={(patch) => onFieldChange(tank.id, patch)}
            onCommit={(patch) => onCommitTank(tank.id, patch)}
          />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recipe (BOM) tab                                                     */
/* ------------------------------------------------------------------ */

function RecipeTab({ recipes, setRecipes, isEditor, dirty, setDirty, onSave, saving }) {
  const [activeBeer, setActiveBeer] = useState(BEER_TYPES[0]);
  const rows = recipes[activeBeer] || [];

  const mutate = (fn) => {
    setRecipes((prev) => ({ ...prev, [activeBeer]: fn(prev[activeBeer] || []) }));
    setDirty(true);
  };

  const updateRow = (id, patch) => mutate((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const deleteRow = (id) => mutate((list) => list.filter((r) => r.id !== id));
  const addRow = () => mutate((list) => [...list, { id: localId(), name: "", qty: 0, unit: "kg" }]);

  return (
    <div>
      <SectionHeading
        icon={ClipboardList}
        title="레시피(BOM) 관리"
        subtitle="맥주 종류별 표준 원재료 배합을 설정하세요. 저장을 눌러야 모든 직원 화면에 반영됩니다"
      />

      <DirtyBanner show={dirty} onSave={onSave} saving={saving} />

      <div className="flex flex-wrap gap-2 mb-5">
        {BEER_TYPES.map((b) => (
          <button
            key={b}
            onClick={() => setActiveBeer(b)}
            className="px-4 py-2 rounded-full text-sm font-semibold border transition-colors"
            style={
              activeBeer === b
                ? { backgroundColor: BEER_COLOR[b], borderColor: BEER_COLOR[b], color: "#fff" }
                : { backgroundColor: "transparent", borderColor: "#D8C79E", color: "#6B7A76" }
            }
          >
            {b}
          </button>
        ))}
      </div>

      <div className="bg-[#FEFBF3] border border-[#E3D3AC] rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#0B3B3B] text-[#F2E7CC]">
              <th className="text-left px-4 py-3 font-medium">원료명</th>
              <th className="text-left px-4 py-3 font-medium w-32">필요 수량</th>
              <th className="text-left px-4 py-3 font-medium w-28">단위</th>
              <th className="w-16"></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-[#8A9490] py-8">
                  등록된 원료가 없습니다.
                </td>
              </tr>
            )}
            {rows.map((row, idx) => (
              <tr key={row.id} className={idx % 2 === 0 ? "bg-white" : "bg-[#FBF3E1]/60"}>
                <td className="px-4 py-2">
                  <input
                    value={row.name}
                    disabled={!isEditor}
                    onChange={(e) => updateRow(row.id, { name: e.target.value })}
                    placeholder="예: 캐스케이드 홉"
                    className="w-full border border-[#D8C79E] rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0B5F5A] disabled:bg-[#F3EEDF] disabled:text-[#8A9490]"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    step="0.1"
                    value={row.qty}
                    disabled={!isEditor}
                    onChange={(e) => updateRow(row.id, { qty: Number(e.target.value) })}
                    className="w-full border border-[#D8C79E] rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0B5F5A] disabled:bg-[#F3EEDF] disabled:text-[#8A9490]"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    value={row.unit}
                    disabled={!isEditor}
                    onChange={(e) => updateRow(row.id, { unit: e.target.value })}
                    className="w-full border border-[#D8C79E] rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0B5F5A] disabled:bg-[#F3EEDF] disabled:text-[#8A9490]"
                  />
                </td>
                <td className="px-2 py-2 text-center">
                  {isEditor && (
                    <button onClick={() => deleteRow(row.id)} className="text-[#B23A2E] hover:bg-[#B23A2E]/10 p-1.5 rounded-md transition-colors" title="삭제">
                      <Trash2 size={16} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {isEditor && (
          <div className="p-3 border-t border-[#E3D3AC] bg-[#FBF3E1]/40">
            <button onClick={addRow} className="flex items-center gap-1.5 text-sm font-medium text-[#0B5F5A] hover:underline">
              <Plus size={16} />
              원료 추가
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inventory tab                                                        */
/* ------------------------------------------------------------------ */

function InventoryTab({ tanks, recipes, stock, setStock, isEditor, dirty, setDirty, onSave, saving }) {
  const ingredientRows = useMemo(() => {
    const nameToUnit = {};
    Object.values(recipes).forEach((rows) => (rows || []).forEach((r) => { if (r.name) nameToUnit[r.name] = r.unit; }));

    const required = {};
    tanks.forEach((tank) => {
      (recipes[tank.beer] || []).forEach((r) => {
        if (!r.name) return;
        required[r.name] = (required[r.name] || 0) + Number(r.qty || 0);
      });
    });

    const allNames = Array.from(new Set([...Object.keys(nameToUnit), ...Object.keys(stock)]));

    return allNames
      .map((name) => {
        const currentStock = Number(stock[name]?.currentStock ?? 0);
        const unit = stock[name]?.unit || nameToUnit[name] || "kg";
        const plannedUsage = Number(required[name] || 0);
        const shortage = plannedUsage - currentStock;
        return { name, unit, currentStock, plannedUsage, shortage };
      })
      .sort((a, b) => b.shortage - a.shortage);
  }, [tanks, recipes, stock]);

  const updateStock = (name, value) => {
    setStock((prev) => ({ ...prev, [name]: { ...(prev[name] || { unit: "kg" }), currentStock: value } }));
    setDirty(true);
  };

  const shortageCount = ingredientRows.filter((r) => r.shortage > 0).length;

  return (
    <div>
      <SectionHeading icon={Warehouse} title="재고 및 발주 관리" subtitle="현재 생산 계획을 기준으로 필요한 발주량이 자동 계산됩니다" />

      <DirtyBanner show={dirty} onSave={onSave} saving={saving} />

      {shortageCount > 0 && (
        <div className="flex items-center gap-2 bg-[#FBEAE7] border border-[#E8B7AE] text-[#8A2E22] rounded-xl px-4 py-3 mb-4 text-sm">
          <AlertTriangle size={18} />
          <span>현재 <b>{shortageCount}개</b> 원료가 재고 부족 상태예요. 빨간색으로 표시된 항목을 발주해 주세요.</span>
        </div>
      )}

      <div className="bg-[#FEFBF3] border border-[#E3D3AC] rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#0B3B3B] text-[#F2E7CC]">
              <th className="text-left px-4 py-3 font-medium">원료명</th>
              <th className="text-left px-4 py-3 font-medium w-32">단위</th>
              <th className="text-left px-4 py-3 font-medium w-40">실제 재고량</th>
              <th className="text-left px-4 py-3 font-medium w-40">소진 예정량</th>
              <th className="text-left px-4 py-3 font-medium w-44">추가 발주 필요량</th>
            </tr>
          </thead>
          <tbody>
            {ingredientRows.map((row, idx) => {
              const isShort = row.shortage > 0;
              return (
                <tr key={row.name} className={isShort ? "bg-[#FBEAE7]" : idx % 2 === 0 ? "bg-white" : "bg-[#FBF3E1]/60"}>
                  <td className="px-4 py-2 font-medium text-[#0B3B3B] flex items-center gap-2">
                    {isShort && <AlertTriangle size={14} className="text-[#B23A2E] shrink-0" />}
                    {row.name}
                  </td>
                  <td className="px-4 py-2 text-[#6B7A76]">{row.unit}</td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      value={row.currentStock}
                      disabled={!isEditor}
                      onChange={(e) => updateStock(row.name, Number(e.target.value))}
                      className="w-28 border border-[#D8C79E] rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0B5F5A] disabled:bg-[#F3EEDF] disabled:text-[#8A9490]"
                    />
                  </td>
                  <td className="px-4 py-2 text-[#0B3B3B]">{row.plannedUsage.toLocaleString()} {row.unit}</td>
                  <td className="px-4 py-2">
                    {isShort ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#B23A2E]">{row.shortage.toLocaleString()} {row.unit} 발주 필요</span>
                    ) : (
                      <span className="text-[#4F8F6B]">여유 {Math.abs(row.shortage).toLocaleString()} {row.unit}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Root component                                                       */
/* ------------------------------------------------------------------ */

const TABS = [
  { key: "dashboard", label: "대시보드", icon: Factory },
  { key: "recipe", label: "레시피 관리", icon: ClipboardList },
  { key: "inventory", label: "재고 및 발주 관리", icon: Warehouse },
];

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [tanks, setTanks] = useState([]);
  const [recipes, setRecipes] = useState({});
  const [stock, setStock] = useState({});
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [lastSync, setLastSync] = useState(null);

  const [recipesDirty, setRecipesDirty] = useState(false);
  const [stockDirty, setStockDirty] = useState(false);
  const [savingRecipes, setSavingRecipes] = useState(false);
  const [savingStock, setSavingStock] = useState(false);

  const [session, setSession] = useState(null); // { token, name, role }
  const [loginOpen, setLoginOpen] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);

  const isEditor = session?.role === "editor";

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  // 세션 복원
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) setSession(JSON.parse(raw));
    } catch {}
  }, []);

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    showToast("보기 전용 모드로 전환되었어요.");
  };

  const handleAuthError = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    showToast("편집 세션이 만료되었어요. 다시 로그인해 주세요.");
    setLoginOpen(true);
  }, [showToast]);

  const fetchData = useCallback(async () => {
    try {
      const data = await apiGet("/api/data");
      setTanks(
        (data.tanks || []).map((t) => ({ ...t }))
      );
      setRecipes((prev) => {
        if (recipesDirty) return prev; // 저장하지 않은 편집 중이면 덮어쓰지 않음
        const withIds = {};
        Object.entries(data.recipes || {}).forEach(([beer, rows]) => {
          withIds[beer] = rows.map((r) => ({ ...r, id: localId() }));
        });
        return withIds;
      });
      setStock((prev) => (stockDirty ? prev : data.stock || {}));
      setLastSync(data.updatedAt);
      setFetchError("");
    } catch (err) {
      setFetchError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipesDirty, stockDirty]);

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, POLL_INTERVAL_MS);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- tanks: auto-save (discrete, low-frequency actions) ---- */

  const onFieldChange = (id, patch) => {
    setTanks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const onCommitTank = (id, patch) => {
    setTanks((prev) => {
      const updated = prev.map((t) => (t.id === id ? { ...t, ...patch } : t));
      pushTanks(updated);
      return updated;
    });
  };

  const pushTanks = async (list) => {
    if (!isEditor) return;
    try {
      await apiPost("/api/tanks", { tanks: list }, session.token);
    } catch (err) {
      if (err.status === 403) handleAuthError();
      else showToast(`저장 실패: ${err.message}`);
    }
  };

  /* ---- recipes / stock: explicit save button ---- */

  const saveRecipes = async () => {
    if (!isEditor) return;
    setSavingRecipes(true);
    try {
      await apiPost("/api/recipes", { recipes }, session.token);
      setRecipesDirty(false);
      showToast("레시피가 저장되었어요. 모든 직원 화면에 반영됩니다.");
      fetchData();
    } catch (err) {
      if (err.status === 403) handleAuthError();
      else showToast(`저장 실패: ${err.message}`);
    } finally {
      setSavingRecipes(false);
    }
  };

  const saveStock = async () => {
    if (!isEditor) return;
    setSavingStock(true);
    try {
      await apiPost("/api/stock", { stock }, session.token);
      setStockDirty(false);
      showToast("재고 정보가 저장되었어요. 모든 직원 화면에 반영됩니다.");
      fetchData();
    } catch (err) {
      if (err.status === 403) handleAuthError();
      else showToast(`저장 실패: ${err.message}`);
    } finally {
      setSavingStock(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F7EFDC]">
      <header className="bg-[#083838] border-b-4 border-[#0B5F5A] sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={48} />
            <div className="leading-none">
              <div className="text-2xl sm:text-3xl text-[#F2C686] tracking-widest" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>PLAYGROUND</div>
              <div className="text-xs sm:text-sm text-[#E9D9A8] tracking-[0.35em]" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>BREWERY</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-1.5 text-xs text-[#B9CFC9]">
              <Wheat size={16} color="#F2C686" />
              생산 관리 대시보드
            </div>
            {isEditor ? (
              <button onClick={logout} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#F2C686] text-[#0B3B3B] hover:opacity-90">
                <LogOut size={13} />
                {session.name} · 편집 모드
              </button>
            ) : (
              <button onClick={() => setLoginOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border border-[#F2C686] text-[#F2C686] hover:bg-[#F2C686]/10">
                <LogIn size={13} />
                보기 전용 · 로그인
              </button>
            )}
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className="relative flex items-center gap-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors"
                style={{ color: active ? "#F2C686" : "#9FB8B2" }}
              >
                <Icon size={16} />
                {tab.label}
                {active && <span className="absolute left-0 right-0 -bottom-[2px] h-[3px] rounded-full" style={{ backgroundColor: "#F2C686" }} />}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-4 text-xs text-[#8A9490]">
          <span>
            {loading ? "불러오는 중..." : fetchError ? `⚠ 동기화 오류: ${fetchError}` : lastSync ? `마지막 동기화: ${new Date(lastSync).toLocaleTimeString("ko-KR")}` : ""}
          </span>
          <button onClick={fetchData} className="flex items-center gap-1 hover:text-[#0B5F5A]">
            <RefreshCw size={12} />
            새로고침
          </button>
        </div>

        {fetchError && (
          <div className="flex items-center gap-2 bg-[#FBEAE7] border border-[#E8B7AE] text-[#8A2E22] rounded-xl px-4 py-3 mb-6 text-sm">
            <AlertTriangle size={18} className="shrink-0" />
            <span>Google Sheets 연동에 문제가 있어요. 환경변수(GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY / GOOGLE_SHEET_ID) 설정을 README와 함께 확인해 주세요.</span>
          </div>
        )}

        {activeTab === "dashboard" && (
          <DashboardTab tanks={tanks} isEditor={isEditor} onFieldChange={onFieldChange} onCommitTank={onCommitTank} />
        )}
        {activeTab === "recipe" && (
          <RecipeTab
            recipes={recipes}
            setRecipes={setRecipes}
            isEditor={isEditor}
            dirty={recipesDirty}
            setDirty={setRecipesDirty}
            onSave={saveRecipes}
            saving={savingRecipes}
          />
        )}
        {activeTab === "inventory" && (
          <InventoryTab
            tanks={tanks}
            recipes={recipes}
            stock={stock}
            setStock={setStock}
            isEditor={isEditor}
            dirty={stockDirty}
            setDirty={setStockDirty}
            onSave={saveStock}
            saving={savingStock}
          />
        )}
      </main>

      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} onLoggedIn={setSession} showToast={showToast} />
      <Toast message={toast} />
    </div>
  );
}
