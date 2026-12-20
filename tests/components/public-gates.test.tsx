import { expect, mock, test } from "bun:test";
import { createContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Isolated process: only client state and external service calls are mocked.
let updated = false;
mock.module("@/lib/comms", () => ({
  IccContext: createContext({}),
  shared: { state: () => [updated, () => {}] },
}));
mock.module("@/lib/api", () => ({ getCharacters: async () => [] }));
mock.module("@/app/(ui)/rubgram/api", () => ({
  calcPrice: async () => 0,
  cancel: async () => {},
  loginDiscord: async () => {},
  loginGachaDiscord: async () => {},
  loginRepairDiscord: async () => {},
}));
mock.module("#/guide/1.png", () => ({ default: "guide1.png" }));
mock.module("#/guide/2.png", () => ({ default: "guide2.png" }));
const { Disclaimer } = await import("@/app/(ui)/artifact/client");
const { WelcomeScreening, DiscordLoginGate } = await import(
  "@/app/(ui)/rubgram/client"
);

function controls() {
  return <input name="name" aria-label="ชื่อ" />;
}
test("Artifact rules gate keeps registration inert until accepted", () => {
  updated = false;
  const html = renderToStaticMarkup(<Disclaimer>{controls()}</Disclaimer>);
  expect(html).not.toContain('disabled=""');
  expect(html).toContain('inert=""');
  expect(html).toContain("อ่านกฎและดำเนินการต่อ");
});
test("Artifact requires rules acceptance even after an update", () => {
  updated = true;
  const html = renderToStaticMarkup(<Disclaimer>{controls()}</Disclaimer>);
  expect(html).not.toContain('disabled=""');
  expect(html).toContain('inert=""');
});
test("Artifact editing can bypass the initial rules gate", () => {
  updated = false;
  const html = renderToStaticMarkup(
    <Disclaimer bypass>{controls()}</Disclaimer>,
  );
  expect(html).not.toContain('disabled=""');
  expect(html).not.toContain('inert=""');
});
test("Rubgram still requires Discord after an update", () => {
  updated = true;
  const html = renderToStaticMarkup(
    <WelcomeScreening session={undefined} userSubs={[]}>
      {controls()}
    </WelcomeScreening>,
  );
  expect(html).toContain('disabled=""');
  expect(html).toContain('inert=""');
  expect(html).not.toContain("ล็อคอินผ่าน Discord");
});
test("Rubgram existing payment can bypass new-registration screening", () => {
  updated = false;
  const html = renderToStaticMarkup(
    <WelcomeScreening session={undefined} userSubs={[]} bypass>
      {controls()}
    </WelcomeScreening>,
  );
  expect(html).not.toContain('disabled=""');
  expect(html).not.toContain('inert=""');
});

test("Rubgram uses a local login prompt without a modal before Discord login", () => {
  const html = renderToStaticMarkup(
    <DiscordLoginGate authenticated={false}>
      <button type="button">เลือกบริการ</button>
    </DiscordLoginGate>,
  );
  expect(html).toContain('inert=""');
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain("blur-sm");
  expect(html).not.toContain("กลับหน้าหลัก");
  expect(html).not.toContain('role="dialog"');
  expect(html).not.toContain('aria-modal="true"');
});
test("Rubgram unlocks its page for an authenticated Discord user", () => {
  const html = renderToStaticMarkup(
    <DiscordLoginGate authenticated>
      <button type="button">เลือกบริการ</button>
    </DiscordLoginGate>,
  );
  expect(html).not.toContain('inert=""');
  expect(html).not.toContain('aria-hidden="true"');
  expect(html).not.toContain("blur-sm");
});

test("Login gate accepts a custom title for other queues", () => {
  const html = renderToStaticMarkup(
    <DiscordLoginGate
      authenticated={false}
      title="เข้าสู่ระบบเพื่อลงคิวรับเปิดกาชา"
      loginAction={async () => {}}
    >
      <button type="button">ลงคิว</button>
    </DiscordLoginGate>,
  );
  expect(html).toContain("เข้าสู่ระบบเพื่อลงคิวรับเปิดกาชา");
  expect(html).not.toContain("รับกรรม");
});
test("Rubgram login gate keeps its default title", () => {
  const html = renderToStaticMarkup(
    <DiscordLoginGate authenticated={false}>
      <button type="button">x</button>
    </DiscordLoginGate>,
  );
  expect(html).toContain("เข้าสู่ระบบเพื่อใช้บริการรับกรรม");
});

test("Repair login gate uses its own title", () => {
  const html = renderToStaticMarkup(
    <DiscordLoginGate
      authenticated={false}
      loginAction={async () => {}}
      title="เข้าสู่ระบบเพื่อลงคิวซ่อมไอดี"
    >
      {controls()}
    </DiscordLoginGate>,
  );
  expect(html).toContain("เข้าสู่ระบบเพื่อลงคิวซ่อมไอดี");
  expect(html).not.toContain("เข้าสู่ระบบเพื่อใช้บริการรับกรรม");
});
