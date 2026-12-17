import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import SuggestionsDropdown from "./SuggestionsDropdown";

const CurrentPath = () => <p data-testid="path">{useLocation().pathname}</p>;

const renderAt = (route = "/") =>
    render(
        <MemoryRouter initialEntries={[route]}>
            <SuggestionsDropdown />
            <CurrentPath />
        </MemoryRouter>,
    );

const open = () => {
    fireEvent.click(screen.getByRole("button", { name: "Suggestions" }));
    return screen.findByRole("menu", { name: "Suggestions" });
};

const expectClosed = () => waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

describe("SuggestionsDropdown", () => {
    it("renders the button initially closed", () => {
        renderAt();

        expect(screen.getByRole("button", { name: "Suggestions" })).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });

    it("opens when clicked and links to the suggestion pages", async () => {
        renderAt();
        const button = screen.getByRole("button", { name: "Suggestions" });

        await open();

        expect(button).toHaveAttribute("aria-expanded", "true");
        const links = screen.getAllByRole("menuitem").map((item) => [item.textContent, item.getAttribute("href")]);
        expect(links).toEqual([
            ["New Doki", "/add"],
            ["General Suggestion", "/suggestion"],
            ["My Suggestions", "/my-suggestions"],
        ]);
    });

    it("also offers to edit the doki being viewed", async () => {
        renderAt("/view/abc123");
        await open();

        expect(screen.getByRole("menuitem", { name: "Edit Current Doki" })).toHaveAttribute("href", "/edit/abc123");
    });

    it("closes when clicking outside", async () => {
        renderAt();
        await open();

        fireEvent.click(document.querySelector(".MuiBackdrop-root"));

        await expectClosed();
    });

    it("goes to the chosen page and closes", async () => {
        renderAt();
        await open();

        fireEvent.click(screen.getByRole("menuitem", { name: "New Doki" }));

        expect(screen.getByTestId("path")).toHaveTextContent("/add");
        await expectClosed();
    });
});
