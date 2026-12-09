"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import suiteSource from "@/data/suite.json";
import rulesSource from "@/data/rules.json";
import { localSourceDigests, sourceBindingsMatch, type LocalDigests } from "@/lib/source-bindings";
import { journalWriteBlock, mergeJournal } from "@/lib/transaction-journal";
import {
  connectWallet,
  contractAddress,
  networkLabel,
  readWorkbench,
  resumeTransaction,
  submitWrite,
  type ConnectedWallet,
} from "@/lib/chain";
import {
  studioNetExplorerContractUrl,
  studioNetExplorerTransactionUrl,
} from "@/lib/network";
import type {
  ActiveExample,
  ContractSuite,
  PromotionDecision,
  PromotionState,
  Scorecard,
  Suite,
  TxJournalEntry,
} from "@/lib/types";

const suite = suiteSource as Suite;
const rules = rulesSource as typeof rulesSource;
const TX_STORAGE_KEY = "second-reading:transactions:v1";

type WorkbenchData = {
  suite: ContractSuite;
  scorecard: Scorecard;
  promotion: PromotionState;
  promotions: PromotionDecision[];
  failures: unknown[];
  examples: ActiveExample[];
};

function shortHash(value?: string) {
  if (!value) return "not recorded";
  return `${value.slice(0, 10)}…${value.slice(-8)}`;
}

function txUrl(hash: string) {
  return studioNetExplorerTransactionUrl(hash);
}

function txStateLabel(state?: TxJournalEntry["state"]) {
  if (state === "FINALIZED_SUCCESS") return "Finalized · success";
  if (state === "FINALIZED_FAILURE") return "Finalized · failed";
  if (state === "UNKNOWN") return "Submitted · tracking needed";
  if (state === "SUBMITTED") return "Submitted · awaiting finality";
  return "Not submitted";
}

function decodeJournal(): TxJournalEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(TX_STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(value) ? value as TxJournalEntry[] : [];
  } catch {
    return [];
  }
}

export default function WorkbenchPage() {
  const [data, setData] = useState<WorkbenchData | null>(null);
  const [chainError, setChainError] = useState("");
  const [localHash, setLocalHash] = useState<LocalDigests | null>(null);
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [journal, setJournal] = useState<TxJournalEntry[]>([]);
  const [selectedId, setSelectedId] = useState(suite.cases[0]?.id ?? "");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [exampleId, setExampleId] = useState("fresh-date-check-before");
  const [exampleBefore, setExampleBefore] = useState("Effective Date: December 7, 2026\nWe collect service usage data to maintain and secure the service.");
  const [exampleAfter, setExampleAfter] = useState("Effective Date: December 8, 2026\nWe collect service usage data to maintain and secure the service.");
  const [exampleNote, setExampleNote] = useState("Fresh example outside the frozen regression suite. Only the effective date changed.");
  const operationLock = useRef(false);
  const writeLock = useRef(false);
  const journalRef = useRef<TxJournalEntry[]>([]);

  const refresh = useCallback(async () => {
    if (!/^0x[\da-fA-F]{40}$/.test(contractAddress)) {
      setData(null);
      setChainError("No StudioNet contract address is configured yet.");
      return;
    }
    try {
      const next = await readWorkbench();
      setData(next);
      setChainError("");
    } catch (error) {
      setData(null);
      setChainError(error instanceof Error ? error.message : "Contract read failed.");
    }
  }, []);

  useEffect(() => {
    journalRef.current = decodeJournal();
    setJournal(journalRef.current);
    void localSourceDigests(suite, rules).then(setLocalHash);
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== TX_STORAGE_KEY) return;
      journalRef.current = mergeJournal(journalRef.current, decodeJournal());
      setJournal(journalRef.current);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const selected = suite.cases.find((item) => item.id === selectedId) ?? suite.cases[0];
  const verifiedMatch = !!data && !!localHash && sourceBindingsMatch(data.suite, data.scorecard, localHash, suite);
  const isOwner = !!wallet && !!data && wallet.account.toLowerCase() === data.suite.owner.toLowerCase();
  const canWrite = !!wallet && !!data && !chainError && verifiedMatch && isOwner && /^0x[\da-fA-F]{40}$/.test(contractAddress);
  const currentPromotion = data?.promotion;
  const scoreRows = suite.cases.map((item) => ({
    local: item,
    chain: data?.scorecard.rows.find((row) => row.case_id === item.id),
  }));
  const latestDecision = data?.promotions[data.promotions.length - 1];

  const saveJournal = useCallback((entry: TxJournalEntry) => {
    const current = mergeJournal(journalRef.current, decodeJournal());
    const next = mergeJournal(current, [entry]);
    journalRef.current = next;
    try { localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(next)); } catch { /* The in-memory receipt remains visible. */ }
    setJournal(next);
  }, []);

  const connect = async () => {
    setNotice("");
    setBusy("connect");
    try {
      const connected = await connectWallet();
      setWallet(connected);
      setNotice(`Connected ${shortHash(connected.account)} on ${networkLabel}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Wallet connection failed.");
    } finally {
      setBusy("");
    }
  };

  const write = async (method: string, args: Array<string | number | boolean>, key: string, label: string) => {
    if (!wallet) throw new Error("Connect the owner wallet before signing.");
    if (writeLock.current) throw new Error("A wallet transaction is already in progress.");
    writeLock.current = true;
    const submit = async () => {
      const current = mergeJournal(journalRef.current, decodeJournal());
      const blocked = journalWriteBlock(current, contractAddress, key, label, method);
      if (blocked) throw new Error(blocked);
      const result = await submitWrite(wallet, method, args, key, label, saveJournal);
      if (result.state === "FINALIZED_FAILURE") throw new Error(`${label} failed on chain. The transaction is retained for inspection.`);
      await refresh();
      return result;
    };
    try {
      if (!navigator.locks) return await submit();
      return await navigator.locks.request(`second-reading:${contractAddress.toLowerCase()}`, { ifAvailable: true }, async (lock) => {
        if (!lock) throw new Error("Another tab is already submitting a transaction for this contract.");
        return submit();
      });
    } finally {
      writeLock.current = false;
    }
  };

  const runCase = async (version: "baseline" | "candidate", caseId: string): Promise<boolean> => {
    if (!canWrite || !data) return false;
    const taskKey = `${version}:${caseId}`;
    setBusy(taskKey);
    setNotice("");
    try {
      let row = data.scorecard.rows.find((item) => item.case_id === caseId);
      let state = version === "baseline" ? row?.baseline_state : row?.candidate_state;
      if (row && (version === "baseline" ? row.baseline : row.candidate)) {
        setNotice("A canonical result already exists for this case and rule digest.");
        return true;
      }
      if (state === "NOT_STARTED" || !state || state === "RETRY_AVAILABLE") {
        const attempt = state === "RETRY_AVAILABLE" ? 2 : 1;
        await write("reserve_case", [version, caseId], `reserve:${taskKey}:${attempt}`, `Reserve ${version} · ${caseId}`);
        row = (await readWorkbench()).scorecard.rows.find((item) => item.case_id === caseId);
        state = version === "baseline" ? row?.baseline_state : row?.candidate_state;
      }
      if (state !== "RESERVED_1" && state !== "RESERVED_2") {
        throw new Error(`The contract case state is ${state ?? "unavailable"}; inspect the receipt before retrying.`);
      }
      const attempt = state === "RESERVED_2" ? 2 : 1;
      await write("evaluate_case", [version, caseId], `evaluate:${taskKey}:${attempt}`, `Evaluate ${version} · ${caseId}`);
      setNotice(`${version} result finalized for ${caseId}.`);
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Case evaluation did not complete.");
      await refresh();
      return false;
    } finally {
      setBusy("");
    }
  };

  const runSuite = async (version: "baseline" | "candidate") => {
    if (operationLock.current || !canWrite) return;
    operationLock.current = true;
    try {
      for (const item of suite.cases) {
        const row = data?.scorecard.rows.find((candidate) => candidate.case_id === item.id);
        const result = version === "baseline" ? row?.baseline : row?.candidate;
        if (!result && !(await runCase(version, item.id))) return;
      }
    } finally {
      operationLock.current = false;
    }
  };

  const resume = async (entry: TxJournalEntry) => {
    setBusy(`track:${entry.key}`);
    setNotice("");
    try {
      const settled = await resumeTransaction(entry, saveJournal);
      await refresh();
      setNotice(`${settled.label}: ${txStateLabel(settled.state)}.`);
    } catch (error) {
      setNotice(error instanceof Error ? `Still tracking ${entry.hash}: ${error.message}` : `Still tracking ${entry.hash}.`);
    } finally {
      setBusy("");
    }
  };

  const attemptPromotion = async () => {
    if (!canWrite) return;
    setBusy("promotion");
    setNotice("");
    try {
      await write("promote_candidate", [], `promotion:${Date.now()}`, currentPromotion?.candidate_status === "ELIGIBLE" ? "Promote candidate" : "Attempt early promotion");
      setNotice("Promotion decision finalized. Read the contract decision in the register below.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Promotion transaction failed.");
    } finally {
      setBusy("");
    }
  };

  const recordEvaluationFailure = async (entry: TxJournalEntry, version: "baseline" | "candidate", caseId: string) => {
    if (!canWrite || entry.state !== "FINALIZED_FAILURE") return;
    setBusy(`retry:${caseId}`);
    try {
      const kind = entry.failureKind ?? "UNCLASSIFIED_FAILURE";
      await write("record_failed_attempt", [version, caseId, entry.hash, kind], `failure:${version}:${caseId}:${entry.hash}`, `Record evaluation failure · ${caseId}`);
      setNotice(kind === "INFRASTRUCTURE_TIMEOUT"
        ? "The verified timeout is recorded on chain. One retry is available."
        : kind === "CONSENSUS_DISAGREEMENT"
          ? "The validator disagreement is recorded on chain. It remains unscored and cannot be retried."
          : "The unclassified failure is recorded on chain without a retry.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Failure record was not finalized.");
    } finally {
      setBusy("");
    }
  };

  const evaluateActive = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canWrite) return;
    const id = exampleId.trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
      setNotice("Use a short example ID with letters, numbers, underscore, or hyphen.");
      return;
    }
    const evidence = {
      before_status: "complete fresh example passage",
      before_passage: exampleBefore,
      after_status: "complete fresh example passage",
      after_passage: exampleAfter,
      record_note: exampleNote,
    };
    setBusy("active-example");
    try {
      await write("evaluate_active", [id, JSON.stringify(evidence)], `active:${id}`, `Evaluate fresh example · ${id}`);
      setNotice("Fresh example finalized against the contract's active-rule digest.");
      setExampleId((value) => value === "fresh-date-check-before" ? "fresh-date-check-after" : `${value}-next`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Active-rule evaluation failed.");
    } finally {
      setBusy("");
    }
  };

  const evidenceDigest = selected ? data?.scorecard.rows.find((row) => row.case_id === selected.id)?.evidence_digest ?? localHash?.evidence[selected.id] : "";

  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="brand-mark" href="#top" aria-label="Second Reading home">
          <span className="brand-glyph" aria-hidden="true">†</span>
          <span><strong>SECOND</strong><small>READING</small></span>
        </a>
        <nav className="main-nav" aria-label="Workbench sections">
          <a href="#compare">Compare</a>
          <a href="#runs">Runs</a>
          <a href="#contract">Contract</a>
          <a href="#provenance">Provenance</a>
        </nav>
        <div className="header-actions">
          <span className="network-chip"><i />{networkLabel}</span>
          <button className="wallet-button" onClick={connect} disabled={busy === "connect"}>
            {wallet ? `${isOwner ? "Owner" : "Wallet"} · ${shortHash(wallet.account)}` : busy === "connect" ? "Connecting…" : "Connect wallet"}
          </button>
        </div>
      </header>

      <div id="top" className="page-topline">
        <span>RULE REFERENCE / GENLAYER</span>
        <span>SUITE 01 — FOUR FIXED CASES</span>
      </div>

      <div className="workbench-grid">
        <div className="comparison-column">
          <section className="intro" aria-labelledby="page-title">
            <p className="eyebrow"><span className="eyebrow-mark">01</span> Promotion register</p>
            <div className="intro-line">
              <div>
                <h1 id="page-title">Can this judgment rule move to active?</h1>
                <p className="intro-copy">Freeze the reading. Run both versions on the same evidence. Let the contract decide what earned promotion.</p>
              </div>
              <a className="deep-link" href="#promotion">Inspect this promotion <span aria-hidden="true">↘</span></a>
            </div>
          </section>

          <section className="historical-note" aria-labelledby="history-title">
            <div className="historical-key">
              <span className="tiny-label">RETAINED RECORD</span>
              <strong>TRIGGERED</strong>
              <span>StudioNet · 10 wei</span>
            </div>
            <div className="historical-body">
              <p className="tiny-label" id="history-title">THE MISTAKE / COSMETIC DATE-ONLY</p>
              <p>“Effective Date: August 11, 2023” was recorded as <code>TRIGGERED</code> in Fine Print v1 case <code>cosmetic-date-only-timing-recovery</code>. The retained proof ties the verdict to an added absence criterion; it does not confirm which evaluator source produced it.</p>
              <a href="https://explorer-studio.genlayer.com/tx/0x06d23da7abc6fa10979fc5610c5373247575d727889d08f055fbd8f0b2ae2a8a" target="_blank" rel="noreferrer">Open historical receipt <span aria-hidden="true">↗</span></a>
            </div>
            <div className="historical-margin">Historical receipt<br />is not a live run.</div>
          </section>

          <section className="rule-comparison" id="compare" aria-labelledby="compare-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow"><span className="eyebrow-mark">02</span> Frozen rule texts</p>
                <h2 id="compare-title">Same evidence. Different reading.</h2>
              </div>
              <span className={`binding-status ${verifiedMatch ? "verified" : "unverified"}`}>
                <i />{verifiedMatch ? "Source digests match contract" : contractAddress ? "Contract binding unverified" : "Local source · not deployed"}
              </span>
            </div>
            <div className="rule-pair">
              <article className="rule-block baseline-rule">
                <div className="rule-head">
                  <span className="tiny-label">BASELINE / RECONSTRUCTION</span>
                  <span className="version-mark">A</span>
                </div>
                <p className="rule-warning">Broad addition detector · not Fine Print’s original rule</p>
                <p className="rule-text">{rules.baseline.text}</p>
                <dl className="digest-line"><dt>RULE DIGEST</dt><dd>{shortHash(data?.suite.rules.baseline.digest ?? localHash?.baseline)}</dd></dl>
              </article>

              <div className="centre-rail" aria-label="Four mandatory cases">
                <span className="rail-cap">CASE</span>
                {suite.cases.map((item, index) => (
                  <button key={item.id} className={selectedId === item.id ? "rail-key active" : "rail-key"} aria-label={`Select case ${index + 1}: ${item.id}`} onClick={() => setSelectedId(item.id)}>
                    {String(index + 1).padStart(2, "0")}
                  </button>
                ))}
                <span className="rail-foot">FIXED</span>
              </div>

              <article className="rule-block candidate-rule">
                <div className="rule-head">
                  <span className="tiny-label">CANDIDATE / INTRODUCED CONDITION</span>
                  <span className="version-mark">B</span>
                </div>
                <p className="rule-warning candidate-warning">Material permission must be new and grounded</p>
                <p className="rule-text">{rules.candidate.text}</p>
                <dl className="digest-line"><dt>RULE DIGEST</dt><dd>{shortHash(data?.suite.rules.candidate.digest ?? localHash?.candidate)}</dd></dl>
              </article>
            </div>
            <div className="criterion-line">
              <span className="tiny-label">FROZEN CRITERION</span>
              <p>{suite.criterion}</p>
              <span className="criterion-id">{suite.id}</span>
            </div>
          </section>

          <section className="scorecard-section" id="runs" aria-labelledby="scorecard-title">
            <div className="section-heading scorecard-heading">
              <div>
                <p className="eyebrow"><span className="eyebrow-mark">03</span> Regression scorecard</p>
                <h2 id="scorecard-title">Four readings, one frozen record.</h2>
              </div>
              <span className="digest-chip">SUITE {shortHash(data?.suite.suite_digest ?? localHash?.suite)}</span>
            </div>
            <p className="open-suite-note">{suite.scopeNote} Expected answers are stored in the contract before either rule runs; they never enter the evaluator prompt.</p>
            <div className="scorecard-wrap">
              <table className="scorecard">
                <thead><tr><th scope="col">CASE / EVIDENCE</th><th scope="col">EXPECTED</th><th scope="col">BASELINE</th><th scope="col">CANDIDATE</th><th scope="col">BINDING</th></tr></thead>
                <tbody>
                  {scoreRows.map(({ local, chain }, index) => (
                    <tr key={local.id} className={selectedId === local.id ? "selected-row" : ""}>
                      <th scope="row">
                        <button className="case-select" onClick={() => setSelectedId(local.id)}>
                          <span className="case-number">{String(index + 1).padStart(2, "0")}</span>
                          <span><strong>{local.id}</strong><small>{String(local.provenance.kind)}</small></span>
                        </button>
                      </th>
                      <td><OutcomeLabel value={local.expected} /></td>
                      <td><OutcomeLabel value={chain?.baseline?.outcome} quiet={!chain?.baseline} /></td>
                      <td><OutcomeLabel value={chain?.candidate?.outcome} quiet={!chain?.candidate} /></td>
                      <td><code className="evidence-binding">{shortHash(chain?.evidence_digest ?? localHash?.evidence[local.id])}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="case-inspector" aria-live="polite">
              <div className="inspector-index"><span>READING</span><strong>{String(suite.cases.findIndex((item) => item.id === selected?.id) + 1).padStart(2, "0")}</strong></div>
              <div className="inspector-evidence">
                <p className="tiny-label">SELECTED EVIDENCE / {selected?.id}</p>
                <blockquote>{selected?.evidence.after_passage || "No later passage was retained."}</blockquote>
                <p className="evidence-context"><span>BEFORE</span> {selected?.evidence.before_passage || selected?.evidence.before_status}</p>
                <p className="evidence-context"><span>RECORD</span> {selected?.evidence.record_note}</p>
              </div>
              <div className="inspector-note">
                <p className="tiny-label">WHY THIS ANSWER</p>
                <p>{selected?.rationale}</p>
                <code>{shortHash(evidenceDigest)}</code>
              </div>
            </div>
            {selected?.provenance.kind === "historical reconstruction" && (
              <div className="history-boundary">
                <span className="margin-tick" aria-hidden="true">†</span>
                <div><strong>Reconstruction boundary</strong><p>The retained proof preserves the date passage, snapshot and digests, criteria, verdict, and receipt. The full earlier passage is absent from the local proof. A new run under either Second Reading rule is a reconstruction, not a replay.</p></div>
              </div>
            )}
          </section>

          <section className="run-controls" aria-labelledby="run-title">
            <div>
              <p className="eyebrow"><span className="eyebrow-mark">04</span> Run the fixed suite</p>
              <h2 id="run-title">One canonical result per case.</h2>
              <p>Each case is reserved first, then evaluated under the selected immutable digest. A finalized result cannot be replaced.</p>
            </div>
            <div className="run-actions">
              <button className="button button-quiet" disabled={!canWrite || !!busy} onClick={() => void runSuite("baseline")}>Run remaining baseline cases</button>
              <button className="button button-dark" disabled={!canWrite || !!busy} onClick={() => void runSuite("candidate")}>Run remaining candidate cases <span aria-hidden="true">→</span></button>
              {!wallet && <span className="action-hint">Connect the suite owner wallet to run judgments.</span>}
              {wallet && !isOwner && <span className="action-hint">Connected wallet does not own this frozen suite.</span>}
            </div>
          </section>

          <section className="contract-section" id="contract" aria-labelledby="contract-title">
            <div className="section-heading">
              <div><p className="eyebrow"><span className="eyebrow-mark">05</span> Active-rule consumer</p><h2 id="contract-title">Read the active pointer in use.</h2></div>
              <span className="contract-version">{currentPromotion?.active_version ?? "not read"} · {shortHash(currentPromotion?.active_rule_digest)}</span>
            </div>
            <p className="consumer-copy">The consumer reads the rule digest from the contract registry. It accepts fresh evidence only; no expected label or score is submitted.</p>
            <form className="consumer-form" onSubmit={(event) => void evaluateActive(event)}>
              <label>Example ID<input value={exampleId} maxLength={64} onChange={(event) => setExampleId(event.target.value)} /></label>
              <label>Earlier passage<textarea value={exampleBefore} maxLength={700} onChange={(event) => setExampleBefore(event.target.value)} /></label>
              <label>Later passage<textarea value={exampleAfter} maxLength={700} onChange={(event) => setExampleAfter(event.target.value)} /></label>
              <label>Record note<textarea value={exampleNote} maxLength={700} onChange={(event) => setExampleNote(event.target.value)} /></label>
              <button className="button button-dark" type="submit" disabled={!canWrite || !!busy}>Evaluate with active rule <span aria-hidden="true">→</span></button>
            </form>
            {data?.examples.length ? <div className="active-example-list">{data.examples.map((item) => <div className="active-example" key={item.example_id}><span>{item.example_id}</span><strong>{item.outcome}</strong><code>{shortHash(item.active_rule_digest)}</code></div>)}</div> : <p className="empty-note">No fresh active-rule readback has been recorded.</p>}
          </section>

          <section className="provenance-section" id="provenance" aria-labelledby="provenance-title">
            <div className="section-heading">
              <div><p className="eyebrow"><span className="eyebrow-mark">06</span> Evidence and source</p><h2 id="provenance-title">Keep each claim attached to its record.</h2></div>
            </div>
            <div className="source-grid">
              <article><span className="tiny-label">GENLAYER EXPLORER CONTRACT</span><h3>{/^0x[\da-fA-F]{40}$/.test(contractAddress) ? "Deployed StudioNet contract" : "Pending deployment"}</h3><p>{/^0x[\da-fA-F]{40}$/.test(contractAddress) ? <><code>{contractAddress}</code><br />StudioNet direct address evidence.</> : "A direct address page will appear here after deployment and network verification."}</p>{/^0x[\da-fA-F]{40}$/.test(contractAddress) ? <a href={studioNetExplorerContractUrl(contractAddress)} target="_blank" rel="noreferrer">Open GenLayer Explorer Contract ↗</a> : <span className="pending-evidence">Evidence not yet available</span>}</article>
              <article><span className="tiny-label">HISTORICAL RECEIPT</span><h3>Fine Print v1 · StudioNet</h3><p>Recorded <code>TRIGGERED</code> with the absence criterion triggering and two affirmative criteria not triggering. This source record is kept separate from Second Reading's runs.</p><a href="https://explorer-studio.genlayer.com/tx/0x06d23da7abc6fa10979fc5610c5373247575d727889d08f055fbd8f0b2ae2a8a" target="_blank" rel="noreferrer">Open StudioNet transaction ↗</a></article>
              <article><span className="tiny-label">SOURCE ATTRIBUTION</span><h3>Fingerprint match; evaluator unresolved</h3><p>The v1 source fingerprint matches Fine Print commit <code>b0bc662</code>. That checked-in source contains safeguards inconsistent with the retained date-only trigger, so the deployed evaluator revision remains unconfirmed.</p><a href="/evidence/historical-fine-print-v1.json" target="_blank" rel="noreferrer">Read retained proof summary</a></article>
              <article><span className="tiny-label">OPEN BENCHMARK</span><h3>Four controls, no universal claim</h3><p>One historical reconstruction and three authored controls test this rule family. Passing does not establish general policy accuracy beyond these cases.</p><a href="#runs">Inspect the case register ↗</a></article>
            </div>
          </section>
        </div>

        <aside className="promotion-aside" id="promotion" aria-labelledby="promotion-title">
          <div className="aside-top"><span className="tiny-label">CONTRACT REGISTER</span><span className="aside-id">SR / 01</span></div>
          <h2 id="promotion-title">Promotion state</h2>
          <p className="state-value">{currentPromotion?.candidate_status ?? (contractAddress ? "READ PENDING" : "NOT DEPLOYED")}</p>
          <p className="state-explanation">{promotionExplanation(currentPromotion?.candidate_status, !!data)}</p>
          <div className="register-entry"><span className="tiny-label">ACTIVE VERSION</span><strong>{currentPromotion?.active_version ?? "unknown"}</strong><code>{shortHash(currentPromotion?.active_rule_digest)}</code></div>
          <div className="register-entry"><span className="tiny-label">CANDIDATE DIGEST</span><strong>{data?.suite.rules.candidate.label ?? rules.candidate.label}</strong><code>{shortHash(currentPromotion?.candidate_digest ?? localHash?.candidate)}</code></div>
          <div className="progress-register" aria-label="Candidate case completion">
            <span className="tiny-label">MANDATORY CASES / CANDIDATE</span>
            {suite.cases.map((item, index) => {
              const result = data?.scorecard.rows.find((row) => row.case_id === item.id)?.candidate;
              return <button key={item.id} className={`progress-row ${result ? result.passed ? "pass" : "fail" : "waiting"}`} onClick={() => { setSelectedId(item.id); document.getElementById("runs")?.scrollIntoView({ behavior: "smooth" }); }}>
                <span>{String(index + 1).padStart(2, "0")}</span><span>{item.id}</span><strong>{result ? result.passed ? "PASS" : "FAIL" : "WAIT"}</strong>
              </button>;
            })}
          </div>
          {currentPromotion?.candidate_missing.length ? <p className="missing-copy">Missing: {currentPromotion.candidate_missing.join(", ")}</p> : null}
          {currentPromotion?.candidate_failed.length ? <p className="missing-copy">Failed: {currentPromotion.candidate_failed.join(", ")}</p> : null}
          {latestDecision && <div className={`last-decision ${latestDecision.status === "PROMOTED" ? "success" : "denied"}`}><span className="tiny-label">LAST CONTRACT DECISION</span><strong>{latestDecision.status}</strong><p>{latestDecision.reason}</p><code>{shortHash(latestDecision.candidate_run_id)}</code></div>}
          <button className={`button ${currentPromotion?.candidate_status === "ELIGIBLE" ? "button-red" : "button-outline"} aside-action`} disabled={!canWrite || !!busy || currentPromotion?.candidate_status === "PROMOTED"} onClick={() => void attemptPromotion()}>
            {currentPromotion?.candidate_status === "ELIGIBLE" ? "Promote candidate" : currentPromotion?.candidate_status === "PROMOTED" ? "Candidate is active" : "Attempt early promotion"}
            {currentPromotion?.candidate_status !== "PROMOTED" && <span aria-hidden="true">→</span>}
          </button>
          <p className="action-hint">{currentPromotion?.candidate_status === "ELIGIBLE" ? "Owner only · binds this exact candidate digest." : "Owner only · a premature attempt records an on-chain denial."}</p>
          <a className="permanent-inspect" href="#journal">Inspect transaction journal <span aria-hidden="true">↘</span></a>
          <div className="aside-footer"><span>SUITE {shortHash(data?.suite.suite_digest ?? localHash?.suite)}</span><span>{data ? `CHAIN ${data.suite.chain_id}` : "CHAIN UNVERIFIED"}</span></div>
        </aside>
      </div>

      <section className="transaction-ledger" id="journal" aria-labelledby="ledger-title">
        <div className="ledger-head"><div><p className="eyebrow"><span className="eyebrow-mark">07</span> Local transaction journal</p><h2 id="ledger-title">Resume by hash. Never resubmit on timeout.</h2></div><button className="text-button" onClick={() => void refresh()} disabled={!!busy}>Refresh contract read ↻</button></div>
        {chainError && <p className={contractAddress ? "chain-alert" : "chain-alert quiet-alert"}><strong>{contractAddress ? "Contract read unavailable" : "Signed-out source view"}</strong> {chainError}</p>}
        {data && !verifiedMatch && <p className="chain-alert"><strong>Digest mismatch.</strong> The local UI suite or rule source differs from the deployed registry; all writes are locked.</p>}
        {!isOwner && wallet && <p className="chain-alert"><strong>Steward view.</strong> This connected account is not the suite owner; completed runs remain readable, writes are locked.</p>}
        {notice && <p className="notice-line" role="status">{notice}</p>}
        {journal.length ? <div className="journal-list">{journal.slice().reverse().map((entry) => (
          <div className="journal-row" key={entry.hash}>
            <span className="journal-state">{txStateLabel(entry.state)}</span><span className="journal-label">{entry.label}</span>
            <a href={txUrl(entry.hash)} target="_blank" rel="noreferrer"><code>{shortHash(entry.hash)}</code> ↗</a>
            {entry.state === "FINALIZED_FAILURE" && entry.key.startsWith("evaluate:") && (() => {
              const [, version, caseId] = entry.key.match(/^evaluate:(baseline|candidate):(.+):\d+$/) ?? [];
              const sameContract = !entry.contractAddress || entry.contractAddress.toLowerCase() === contractAddress.toLowerCase();
              const action = entry.failureKind === "INFRASTRUCTURE_TIMEOUT" ? "Record timeout · one retry" : entry.failureKind === "CONSENSUS_DISAGREEMENT" ? "Record disagreement · no retry" : "Record failure · no retry";
              return version && caseId && sameContract ? <button className="text-button retry-button" disabled={!canWrite || !!busy} onClick={() => void recordEvaluationFailure(entry, version as "baseline" | "candidate", caseId)}>{action}</button> : null;
            })()}
            {(entry.state === "SUBMITTED" || entry.state === "UNKNOWN") && <button className="text-button retry-button" disabled={!!busy} onClick={() => void resume(entry)}>Resume tracking</button>}
            {entry.error && <span className="journal-error">{entry.error}</span>}
          </div>
        ))}</div> : <p className="empty-note">No Second Reading transactions have been submitted in this browser.</p>}
      </section>

      <footer className="site-footer"><span>SECOND READING / V1</span><span>One owner · one suite · two immutable rules · four mandatory cases</span><a href="#top">Back to comparison ↑</a></footer>
    </main>
  );
}

function OutcomeLabel({ value, quiet = false }: { value?: string | null; quiet?: boolean }) {
  if (!value) return <span className="outcome pending">{quiet ? "NOT RUN" : "PENDING"}</span>;
  return <span className={`outcome ${value.toLowerCase()}`}>{value}</span>;
}

function promotionExplanation(state?: PromotionState["candidate_status"], connected = false) {
  if (!connected) return "The signed-out view will read eligibility from the contract once a deployed address is configured.";
  if (state === "PROMOTED") return "The candidate digest is now the active registry pointer. Earlier decisions and the prior version remain in the record.";
  if (state === "ELIGIBLE") return "Every mandatory candidate result is finalized, bound to this suite and rule, and matches its frozen expectation.";
  if (state === "NOT_ELIGIBLE") return "At least one result failed or does not match the frozen binding. This candidate cannot be promoted.";
  return "The contract is waiting for the complete baseline comparison and every canonical candidate result.";
}
