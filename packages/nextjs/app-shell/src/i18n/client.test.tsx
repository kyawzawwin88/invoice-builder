import { render, screen } from "@testing-library/react";
import { LocaleProvider, useLocale, useMessages } from "./client";
import { defineMessages } from "./translate";

const messages = defineMessages({ hello: "Hello {term}" }, { hello: "မင်္ဂလာပါ {term}" });

function Probe() {
  const t = useMessages(messages);
  const { language, term } = useLocale();
  return <p>{`${language} ${term} ${t("hello")}`}</p>;
}

describe("client locale", () => {
  it("is English and Customer without a provider", () => {
    render(<Probe />);
    expect(screen.getByText("en customer Hello customer")).toBeTruthy();
  });

  it("follows the provider", () => {
    render(
      <LocaleProvider language="my" term="client">
        <Probe />
      </LocaleProvider>,
    );
    expect(screen.getByText("my client မင်္ဂလာပါ ကလိုင်းယင့်")).toBeTruthy();
  });
});
