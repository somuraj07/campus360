import { render, screen } from "@testing-library/react";
import ApprovedCertificates from "@/app/_components/components/parent/certificates/ApprovedCertificates";

const makeCert = (overrides = {}) => ({
  id: "abc123",
  title: "Test Cert",
  description: null,
  issuedDate: "2026-03-01T00:00:00.000Z",
  certificateUrl: "https://example.com/cert.pdf",
  student: { user: { name: "Student Name" } },
  ...overrides,
});

describe("ApprovedCertificates", () => {
  it("shows a message when there are no certificates", () => {
    render(<ApprovedCertificates certificates={[]} />);
    expect(screen.getByText(/No certificates yet/i)).toBeInTheDocument();
  });

  it("renders download link when url present", () => {
    render(<ApprovedCertificates certificates={[makeCert()]} />);
    const link = screen.getByLabelText(/download certificate/i);
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "https://example.com/cert.pdf");
    expect(link).toHaveAttribute("download");
  });

  it("disables link when url is null", () => {
    render(<ApprovedCertificates certificates={[makeCert({ certificateUrl: null })]} />);
    // small download icon should not be present
    expect(screen.queryByLabelText(/download certificate/i)).not.toBeInTheDocument();
    expect(screen.getByText(/PDF not available yet/i)).toBeInTheDocument();
  });
});