import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ImageModal from "./ImageModal";

describe("ImageModal", () => {
    const mockImages = [
        {
            image_name: "Image 1",
            urlWebp: "img1.webp",
            image_ext: ".webp",
        },
        {
            image_name: "Video 1",
            urlOrig: "vid1.mp4",
            image_ext: ".mp4",
        },
    ];

    const mockOnClose = vi.fn();
    const mockOnNavigate = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders image correctly", () => {
        render(<ImageModal images={mockImages} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        expect(screen.getByText("Image 1")).toBeInTheDocument();
        const img = screen.getByRole("img");
        expect(img).toHaveAttribute("src", "img1.webp");
        expect(screen.getByText("1 / 2")).toBeInTheDocument();
    });

    it("renders video correctly", () => {
        render(<ImageModal images={mockImages} selectedIndex={1} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        expect(screen.getByText("Video 1")).toBeInTheDocument();
        // Since it's a video tag, try to find it by tag or src
        const video = document.querySelector("video");
        expect(video).toBeInTheDocument();
        expect(video).toHaveAttribute("src", "vid1.mp4");
        expect(screen.getByText("2 / 2")).toBeInTheDocument();
    });

    it("calls onNavigate when clicking next", () => {
        render(<ImageModal images={mockImages} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        const nextBtn = screen.getByRole("button", { name: /Next Image/i });
        fireEvent.click(nextBtn);

        expect(mockOnNavigate).toHaveBeenCalledWith(1);
    });

    it("calls onClose when clicking close button", () => {
        render(<ImageModal images={mockImages} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        const closeBtn = screen.getByRole("button", { name: "Close" });
        fireEvent.click(closeBtn);

        expect(mockOnClose).toHaveBeenCalled();
    });

    it("calls onClose when clicking around the image, but not on it or its details", () => {
        render(<ImageModal images={mockImages} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        fireEvent.click(screen.getByRole("img"));
        fireEvent.click(screen.getByRole("heading", { name: "Image 1" }));
        expect(mockOnClose).not.toHaveBeenCalled();

        fireEvent.click(screen.getByTestId("image-area"));
        expect(mockOnClose).toHaveBeenCalled();
    });

    it("moves with the arrow keys, stopping at either end, and closes with Escape", () => {
        render(<ImageModal images={mockImages} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        fireEvent.keyDown(document.body, { key: "ArrowLeft" });
        expect(mockOnNavigate).not.toHaveBeenCalled();

        fireEvent.keyDown(document.body, { key: "ArrowRight" });
        expect(mockOnNavigate).toHaveBeenCalledWith(1);

        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(mockOnClose).toHaveBeenCalled();
    });

    it("says so when the browser can't copy images", async () => {
        render(<ImageModal images={mockImages} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        fireEvent.click(screen.getByRole("button", { name: "Copy Image" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Copying images is not supported in your browser.");
    });

    it("renders the source as a link when it is a URL", () => {
        const images = [
            {
                image_name: "With URL source",
                urlWebp: "x.webp",
                image_ext: ".webp",
                source: "https://twitter.com/artist/status/123",
            },
        ];
        render(<ImageModal images={images} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        // The URL itself is the link text, so it reads as a link
        const link = screen.getByRole("link", { name: "twitter.com/artist/status/123" });
        expect(link).toHaveAttribute("href", "https://twitter.com/artist/status/123");
        expect(link).toHaveAttribute("target", "_blank");
        expect(screen.getByText("Source").nextSibling).toContainElement(link);
    });

    it("renders the source as plain text when it is not a URL", () => {
        const images = [
            {
                image_name: "With text source",
                urlWebp: "x.webp",
                image_ext: ".webp",
                source: "@artist_handle",
            },
        ];
        render(<ImageModal images={images} selectedIndex={0} onClose={mockOnClose} onNavigate={mockOnNavigate} />);

        expect(screen.queryByRole("link")).not.toBeInTheDocument();
        expect(screen.getByText("Source").nextSibling).toHaveTextContent("@artist_handle");
    });
});
