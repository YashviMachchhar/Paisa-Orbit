import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpRight,
  Layers,
  ReceiptText,
  Search,
  TrendingUp,
} from "lucide-react";
import { getCategoryIcon } from "../lib/categoryIcons";
import { formatINR } from "../lib/indianFormat";
import { CATEGORIES, CategoryName, Transaction } from "../lib/types";

interface TransactionTableProps {
  transactions: Transaction[];
  onUpdateCategory: (txId: string, newCategory: CategoryName) => void;
  onUpdateDescription: (txId: string, newDescription: string) => void;
}

type SortKey = "dateISO" | "merchant" | "category" | "debit" | "credit";
type TypeFilter = "all" | "expenses" | "income" | "investments" | "excluded";

export function TransactionTable({
  transactions,
  onUpdateCategory,
  onUpdateDescription,
}: TransactionTableProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("dateISO");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [visibleLimit, setVisibleLimit] = useState<number>(30);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftDesc, setDraftDesc] = useState<string>("");

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(
        key === "dateISO" || key === "debit" || key === "credit" ? "desc" : "asc",
      );
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (q) {
          const hit =
            tx.description.toLowerCase().includes(q) ||
            tx.merchant.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (categoryFilter !== "all" && tx.category !== categoryFilter) {
          return false;
        }
        if (typeFilter === "expenses") {
          return tx.debit > 0 && !tx.isExcludedExpense && !tx.isInvestment;
        }
        if (typeFilter === "income") {
          return tx.credit > 0 && tx.category !== "Self-Transfer";
        }
        if (typeFilter === "investments") {
          return tx.isInvestment || tx.category === "Investments & SIP";
        }
        if (typeFilter === "excluded") {
          return (
            tx.isExcludedExpense ||
            tx.category === "Self-Transfer" ||
            tx.category === "Credit Card Bill"
          );
        }
        return true;
      })
      .sort((a, b) => {
        const mult = sortDir === "asc" ? 1 : -1;
        if (sortKey === "debit") return (a.debit - b.debit) * mult;
        if (sortKey === "credit") return (a.credit - b.credit) * mult;
        return a[sortKey].localeCompare(b[sortKey]) * mult;
      });
  }, [transactions, search, categoryFilter, typeFilter, sortKey, sortDir]);

  const displayed = filtered.slice(0, visibleLimit);

  const filterTabs: Array<{
    id: TypeFilter;
    label: string;
    Icon: typeof Layers;
  }> = [
    { id: "all", label: "All", Icon: Layers },
    { id: "expenses", label: "Expenses", Icon: ArrowUpRight },
    { id: "investments", label: "SIPs", Icon: TrendingUp },
    { id: "income", label: "Income", Icon: ArrowDownLeft },
    { id: "excluded", label: "Excluded", Icon: ArrowLeftRight },
  ];

  return (
    <section
      className="monsoon-card rounded-2xl p-6 space-y-5"
      aria-label="Editable Transaction Ledger"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ReceiptText className="w-5 h-5 text-[#58111A] dark:text-[#A6445D]" />
          <div>
            <h3 className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
              Transaction Ledger
            </h3>
            <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99] font-num tabular-nums">
              {displayed.length} of {filtered.length} rows · Inline editable
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#2A1E17]/45 dark:text-[#B8AC99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant..."
              autoComplete="off"
              aria-label="Search transactions"
              className="rounded-xl bg-[#FAF6F0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/20 pl-9 pr-3 py-2 text-sm text-[#2A1E17] dark:text-[#E7DECD] placeholder:text-[#2A1E17]/40 dark:placeholder:text-[#B8AC99]/60 focus:outline-none focus:border-[#A6445D] w-56"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl bg-[#FAF6F0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/20 px-3 py-2 text-sm text-[#2A1E17] dark:text-[#E7DECD] focus:outline-none focus:border-[#A6445D]"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F3ECE0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/14 w-fit">
        {filterTabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTypeFilter(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              typeFilter === id
                ? "bg-[#58111A] dark:bg-[#A6445D] text-[#FAF6F0]"
                : "text-[#2A1E17]/75 dark:text-[#B8AC99] hover:text-[#142F40] dark:hover:text-[#E7DECD]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#D2C4AE] dark:border-[#E7DECD]/14 bg-[#F3ECE0]/65 dark:bg-[#18110E]/65">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#D2C4AE] dark:border-[#E7DECD]/14 text-xs text-[#2A1E17]/70 dark:text-[#B8AC99]">
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => toggleSort("dateISO")}
                  className="inline-flex items-center gap-1.5 hover:text-[#142F40] dark:hover:text-[#E7DECD] cursor-pointer"
                >
                  <span>Date</span>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => toggleSort("merchant")}
                  className="inline-flex items-center gap-1.5 hover:text-[#142F40] dark:hover:text-[#E7DECD] cursor-pointer"
                >
                  <span>Merchant</span>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => toggleSort("category")}
                  className="inline-flex items-center gap-1.5 hover:text-[#142F40] dark:hover:text-[#E7DECD] cursor-pointer"
                >
                  <span>Category</span>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("debit")}
                  className="inline-flex items-center gap-1.5 hover:text-[#142F40] dark:hover:text-[#E7DECD] cursor-pointer"
                >
                  <span>Debit</span>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("credit")}
                  className="inline-flex items-center gap-1.5 hover:text-[#142F40] dark:hover:text-[#E7DECD] cursor-pointer"
                >
                  <span>Credit</span>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </th>
              <th className="py-3 px-4 text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D2C4AE]/65 dark:divide-[#E7DECD]/8 font-num tabular-nums">
            {displayed.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-sm text-[#2A1E17]/60 dark:text-[#B8AC99]"
                >
                  No matching transactions
                </td>
              </tr>
            ) : (
              displayed.map((tx) => {
                const CatIcon = getCategoryIcon(tx.category);
                return (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#FAF6F0]/90 dark:hover:bg-[#241A16]/85 transition-colors"
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap text-xs text-[#2A1E17]/80 dark:text-[#B8AC99]">
                      {tx.displayDate}
                    </td>
                    <td className="py-2.5 px-4 max-w-md">
                      <div className="flex items-center gap-2 font-medium text-[#142F40] dark:text-[#E7DECD] text-xs">
                        <CatIcon className="w-3.5 h-3.5 text-[#62929E] shrink-0" />
                        <span>{tx.merchant}</span>
                        {tx.isExcludedExpense && (
                          <span className="text-[11px] text-[#2A1E17]/55 dark:text-[#B8AC99]/75 font-normal">
                            · Excluded
                          </span>
                        )}
                      </div>
                      {editingId === tx.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            onUpdateDescription(tx.id, draftDesc);
                            setEditingId(null);
                          }}
                          className="mt-1 flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={draftDesc}
                            onChange={(e) => setDraftDesc(e.target.value)}
                            autoFocus
                            onBlur={() => {
                              onUpdateDescription(tx.id, draftDesc);
                              setEditingId(null);
                            }}
                            className="w-full rounded bg-[#FAF6F0] dark:bg-[#241A16] border border-[#A6445D] px-2 py-1 text-xs text-[#2A1E17] dark:text-[#E7DECD] focus:outline-none"
                          />
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(tx.id);
                            setDraftDesc(tx.description);
                          }}
                          title="Edit narration"
                          className="text-left text-xs text-[#2A1E17]/60 dark:text-[#B8AC99] hover:text-[#142F40] dark:hover:text-[#E7DECD] truncate max-w-sm block cursor-text pl-5.5"
                        >
                          {tx.description}
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={tx.category}
                        onChange={(e) =>
                          onUpdateCategory(tx.id, e.target.value as CategoryName)
                        }
                        aria-label={`Category for ${tx.merchant}`}
                        className="rounded-lg bg-[#FAF6F0] dark:bg-[#241A16] border border-[#D2C4AE] dark:border-[#E7DECD]/18 px-2.5 py-1.5 text-xs text-[#2A1E17] dark:text-[#E7DECD] focus:outline-none focus:border-[#A6445D]"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right font-num text-xs text-[#6E1E1B] dark:text-[#E07A86] privacy-amount">
                      {tx.debit > 0 ? formatINR(tx.debit) : "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num text-xs text-[#393A10] dark:text-[#62929E] privacy-amount">
                      {tx.credit > 0 ? formatINR(tx.credit) : "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num text-xs text-[#142F40] dark:text-[#E7DECD]/85 privacy-amount">
                      {tx.balance !== null ? formatINR(tx.balance) : "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > visibleLimit && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 40)}
            className="btn-3d btn-3d-surface rounded-xl px-5 py-2 text-xs"
          >
            Load more ({filtered.length - visibleLimit})
          </button>
        </div>
      )}
    </section>
  );
}
