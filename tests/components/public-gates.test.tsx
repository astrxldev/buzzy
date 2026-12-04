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
}));
mock.module("#/guide/1.png", () => ({ default: "guide1.png" }));
mock.module("#/guide/2.png", () => ({ default: "guide2.png" }));
const { Disclaimer } = await import("@/app/(ui)/artifact/client");
const { WelcomeScreening } = await import("@/app/(ui)/rubgram/client");

function controls() {
  return <input name="name" aria-label="ชื่อ" />;
}
test("Artifact rules gate keeps registration inert until accepted", () => {
  updated = false;
  const html = renderToStaticMarkup(<Disclaimer>{controls()}</Disclaimer>);
  expect(html).toContain('disabled=""');
  expect(html).toContain('inert=""');
  expect(html).toContain("อ่านกฎและดำเนินการต่อ");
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
  expect(html).toContain("ล็อคอินผ่าน Discord");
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
