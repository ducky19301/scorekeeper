import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StoreProvider, useStore } from "@/lib/store";
import { AddPlayerDialog, AwardShelf } from "./dialogs";

function Harness() {
  const {
    state,
    loaded,
    roomCode,
    createRoom,
    identityPlayerId,
    setIdentity,
    sendMessage,
  } = useStore();
  if (!loaded) return <p>loading</p>;
  if (!roomCode) {
    return <button onClick={createRoom}>Create room</button>;
  }
  return (
    <div>
      <p>{state.players.length} players</p>
      <p>{state.messages.length} messages</p>
      {state.messages.map((message) => (
        <p key={message.id}>{message.text}</p>
      ))}
      {state.players.map((p) => (
        <div key={p.id}>
          <p>{p.name}</p>
          <button onClick={() => setIdentity(p.id)}>I'm {p.name}</button>
          <AwardShelf playerId={p.id} />
        </div>
      ))}
      {identityPlayerId && (
        <button
          onClick={() =>
            sendMessage("Still love you even when you win", "preset")
          }
        >
          Send preset
        </button>
      )}
      <AddPlayerDialog onClose={() => {}} />
    </div>
  );
}

describe("player flow", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/");
    // No Pages Function in jsdom: sync reports setup-needed and the room
    // cache keeps changes pending instead of losing them.
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "sync_not_configured" }), {
            status: 503,
            headers: { "content-type": "application/json" },
          }),
      ),
    );
  });

  it("creates a room, adds a player, shows locked awards with goals", async () => {
    const user = userEvent.setup();
    render(
      <StoreProvider>
        <Harness />
      </StoreProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Create room" }),
    );
    expect(await screen.findByText("0 players")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("e.g. Sam"), "Natalie");
    await user.click(screen.getByRole("button", { name: "Add player" }));
    expect(await screen.findByText("1 players")).toBeInTheDocument();
    expect(screen.getByText("First Win")).toBeInTheDocument();
    expect(screen.getByText("Win 10 points in a row")).toBeInTheDocument();
    expect(screen.getAllByText("0 / 10").length).toBeGreaterThan(0);

    // Identity + message flow, persisted in the room cache.
    await user.click(screen.getByRole("button", { name: "I'm Natalie" }));
    await user.click(screen.getByRole("button", { name: "Send preset" }));
    expect(await screen.findByText("1 messages")).toBeInTheDocument();
    expect(
      screen.getByText("Still love you even when you win"),
    ).toBeInTheDocument();
    const room = localStorage.getItem("scorekeeper.lastRoom.v1");
    expect(room).toBeTruthy();
    expect(localStorage.getItem(`scorekeeper.room.${room}.v1`)).toContain(
      "Natalie",
    );
    expect(
      localStorage.getItem(`scorekeeper.identity.${room}.v1`),
    ).toBeTruthy();
  });
});
