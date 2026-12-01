import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FormFieldErrorMessage } from "@/components/form";

test("detected music error renders a clickable, escaped YouTube link", () => {
  const html = renderToStaticMarkup(<FormFieldErrorMessage message={'Detected <song>'} link={{ href: "https://www.youtube.com/results?search_query=song", label: "Find on YouTube" }} />);
  expect(html).toContain('role="alert"');
  expect(html).toContain("Detected &lt;song&gt;");
  expect(html).toContain('href="https://www.youtube.com/results?search_query=song"');
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("Find on YouTube");
});

test("unavailable errors render without a link and unsafe links are discarded", () => {
  expect(renderToStaticMarkup(<FormFieldErrorMessage message="Unavailable" />)).not.toContain("<a");
  expect(renderToStaticMarkup(<FormFieldErrorMessage message="Unavailable" link={{ href: "javascript:alert(1)", label: "Unsafe" }} />)).not.toContain("<a");
});
