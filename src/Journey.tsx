import { useState, type CSSProperties } from "react";
import { JOURNEYS, byJourney } from "./screens/registry";

const MONO = "'IBM Plex Mono', monospace";

export default function Journey() {
  const [journey, setJourney] = useState(JOURNEYS[0].id);
  const [step, setStep] = useState(0);

  const screens = byJourney(journey);
  const current = screens[Math.min(step, screens.length - 1)];
  const meta = current?.meta;
  const Body = current?.Component;

  const pick = (j: typeof journey) => {
    setJourney(j);
    setStep(0);
  };

  const chip = (on: boolean): CSSProperties => ({
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 500,
    padding: "8px 14px",
    borderRadius: 999,
    border: `1px solid ${on ? "#0868FF" : "#d5def2"}`,
    background: on ? "#0868FF" : "#FFFFFF",
    color: on ? "#FFFFFF" : "#454B5C",
    whiteSpace: "nowrap",
  });

  return (
    <div
      data-pad
      style={{
        background: "#FFFFFF",
        border: "1px solid #d5def2",
        borderRadius: 18,
        padding: "34px 34px 30px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div
            style={{
              fontFamily: MONO,
              fontSize: 13,
              letterSpacing: "0.02em",
              color: "#7A8296",
            }}
          >
            SEE IT IN A PRODUCT
          </div>
          <h2
            style={{
              margin: "10px 0 0",
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: "-0.03em",
            }}
          >
            From API call to customer experience.
          </h2>
        </div>
        <div style={{ fontFamily: MONO, fontSize: 13, color: "#7A8296" }}>
          {JOURNEYS.length} FLOWS
        </div>
      </div>
      <p
        style={{
          margin: "12px 0 18px",
          fontSize: 15.5,
          lineHeight: 1.6,
          maxWidth: "72ch",
          color: "#454B5C",
        }}
      >
        Walk through onboarding, funding, spending and payouts to see how
        Blueballs can sit behind a financial product. Each step pairs the
        customer experience with the API call behind it.
      </p>

      <div
        className="bb-swipe-chips"
        style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 8 }}
      >
        {JOURNEYS.filter((j) => byJourney(j.id).length > 0).map((j) => (
          <button
            key={j.id}
            onClick={() => pick(j.id)}
            style={chip(j.id === journey)}
          >
            {j.label}
            <span
              style={{
                fontFamily: MONO,
                fontSize: 13,
                marginLeft: 7,
                opacity: 0.75,
              }}
            >
              {byJourney(j.id).length}
            </span>
          </button>
        ))}
      </div>
      <div style={{ fontSize: 13.5, color: "#5B6376", marginBottom: 18 }}>
        {JOURNEYS.find((j) => j.id === journey)?.blurb}
      </div>

      {meta && Body && (
        <div
          data-col
          style={{
            display: "grid",
            gridTemplateColumns: "380px 1fr",
            gap: 20,
            alignItems: "start",
          }}
        >
          <div
            style={{
              background: "#EDEFF4",
              border: "1px solid #d5def2",
              borderRadius: 18,
              padding: "22px 20px",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              className="bb-device-frame"
              style={{
                width: 328,
                border: "1px solid #C9CEDA",
                borderRadius: 44,
                background: "#07144F",
                padding: 10,
                boxShadow: "0 18px 40px rgba(20,22,28,0.16)",
              }}
            >
              <div
                style={{
                  background: "#F4F5F8",
                  borderRadius: 35,
                  overflow: "hidden",
                  height: 660,
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "13px 24px 4px",
                    fontSize: 14,
                    fontWeight: 600,
                    letterSpacing: "-0.01em",
                  }}
                >
                  <span>9:41</span>
                  <div
                    style={{
                      display: "flex",
                      gap: 5,
                      alignItems: "center",
                      fontFamily: MONO,
                      fontSize: 13,
                    }}
                  >
                    <span>▮▮▮</span>
                    <span>ᯤ</span>
                    <span>▰</span>
                  </div>
                </div>
                <Body />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: 20,
                    fontWeight: 600,
                    letterSpacing: "-0.025em",
                  }}
                >
                  {meta.title}
                </h3>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: 13,
                    letterSpacing: "0.02em",
                    color: meta.live ? "#2E7D53" : "#7A8296",
                    background: meta.live ? "#E3F1E9" : "#ECEEF2",
                    border: `1px solid ${meta.live ? "#BFE0CD" : "#d5def2"}`,
                    borderRadius: 999,
                    padding: "3px 9px",
                  }}
                >
                  {meta.live ? "SANDBOX RESPONSE" : "EXAMPLE UI"}
                </span>
              </div>
              <p
                style={{
                  margin: "8px 0 0",
                  fontSize: 14.5,
                  lineHeight: 1.6,
                  color: "#454B5C",
                  maxWidth: "60ch",
                }}
              >
                {meta.blurb}
              </p>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 13,
                  letterSpacing: "0.02em",
                  color: "#7A8296",
                }}
              >
                API REQUEST
              </div>
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 13,
                  color: "#0647E8",
                  border: "1px solid #CCE6FF",
                  background: "#EAF4FF",
                  borderRadius: 999,
                  padding: "5px 12px",
                }}
              >
                {meta.endpoint}
              </div>
            </div>
            <div
              style={{
                background: "#07144F",
                color: "#E4E7EE",
                borderRadius: 14,
                padding: "20px 22px",
                fontFamily: MONO,
                fontSize: 14.5,
                lineHeight: 1.7,
                whiteSpace: "pre-wrap",
                overflowX: "auto",
                maxHeight: 420,
              }}
            >
              {meta.code}
            </div>

            <ol
              style={{ listStyle: "none", margin: 0, padding: 0 }}
              aria-label="Steps"
            >
              {screens.map((s, i) => (
                <li key={s.meta.id}>
                  <button
                    onClick={() => setStep(i)}
                    aria-current={i === step ? "step" : undefined}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "28px 1fr",
                      gap: 10,
                      width: "100%",
                      padding: "13px 14px",
                      border: 0,
                      borderTop: "1px solid #DDE2EC",
                      background: i === step ? "#EAF1FF" : "transparent",
                      color: "#07144F",
                      cursor: "pointer",
                      fontSize: 16,
                      fontWeight: i === step ? 600 : 400,
                      textAlign: "left",
                    }}
                  >
                    <span style={{ color: "#0647E8" }}>{i + 1}</span>
                    {s.meta.title}
                  </button>
                </li>
              ))}
            </ol>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={() => setStep(Math.max(0, step - 1))}
                disabled={step === 0}
                style={{
                  fontSize: 14,
                  fontWeight: 500,
                  padding: "10px 16px",
                  borderRadius: 10,
                  border: "1px solid #d5def2",
                  background: "#FFFFFF",
                  color: step === 0 ? "#B4BAC8" : "#07144F",
                  cursor: step === 0 ? "default" : "pointer",
                }}
              >
                ← Back
              </button>
              <button
                onClick={() => setStep(Math.min(screens.length - 1, step + 1))}
                disabled={step >= screens.length - 1}
                style={{
                  fontSize: 14,
                  fontWeight: 500,
                  padding: "10px 18px",
                  borderRadius: 10,
                  border: "1px solid #07144F",
                  background:
                    step >= screens.length - 1 ? "#FFFFFF" : "#07144F",
                  color: step >= screens.length - 1 ? "#B4BAC8" : "#FFFFFF",
                  cursor: step >= screens.length - 1 ? "default" : "pointer",
                }}
              >
                Next step →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
