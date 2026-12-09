"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The API returned an unexpected response. Check that the API server and database are running.");
  }
  if (!response.ok) {
    if (response.status === 401) {
      window.location.assign("/");
    }
    if (response.status === 403) {
      window.location.assign("/admin2/templates");
    }
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

const defaultTemplatePositions = {
  name: { x: 50, y: 54 },
  event: { x: 50, y: 71 },
  date: { x: 50, y: 80 },
  qr: { x: 89, y: 84 },
  certificateId: { x: 50, y: 94 },
  team: { x: 56, y: 48 },
  visibility: { name: true, team: true, event: true, date: true, qr: true, certificateId: true },
};
const defaultParticipantRequirements = { rollNumber: false, teamName: false };
const defaultCertificateFieldSizes = { certificateId: 10 };

const submittedPdfPositions = {
  ...defaultTemplatePositions,
  name: { x: 50, y: 38.5 },
  team: { x: 56, y: 48.5 },
  qr: { x: 90, y: 84.5 },
  certificateId: { x: 56, y: 95 },
};

const positionLabels = {
  name: "Student name",
  team: "Team name",
  event: "Event name",
  date: "Event date",
  qr: "QR code",
  certificateId: "Unique certificate ID",
};

const submittedPdfPositionLabels = {
  name: "Student name",
  team: "Team name",
  qr: "QR code",
  certificateId: "Certificate ID",
};

const qrPreviewCells = [
  "111111101001101111111", "100000101111001000001", "101110101001101011101",
  "101110100110001011101", "101110101011101011101", "100000101010101000001",
  "111111101010101111111", "000000001111100000000", "110101111001011011010",
  "001111000110101101101", "111001110111100010011", "010110011000111100110",
  "101011101111010011001", "000000001010011101110", "111111101101110010101",
  "100000100011001111010", "101110101110110100101", "101110100100011010110",
  "101110101011101110001", "100000101100010001111", "111111101011101010101",
];

let previewTextMeasureContext;

function fitPreviewText(text, position, baseSize, minimumSize, maxWidthRatio, previewWidth, pageWidth,
  bold = false) {
  const centerX = previewWidth * position.x / 100;
  const maxWidth = Math.min(
    previewWidth * maxWidthRatio,
    2 * Math.min(centerX, previewWidth - centerX),
  );
  const scale = previewWidth / pageWidth;
  let fontSize = baseSize * scale;
  const minFontSize = minimumSize * scale;
  if (typeof document === "undefined") {
    return { fontSize, text, width: text.length * fontSize * 0.5, maxWidth };
  }
  if (!previewTextMeasureContext) {
    previewTextMeasureContext = document.createElement("canvas").getContext("2d");
  }
  const context = previewTextMeasureContext;
  if (!context) return { fontSize, text, width: text.length * fontSize * 0.5, maxWidth };
  const family = bold ? "Arial, sans-serif" : "Arial, sans-serif";
  const measure = (value, size) => {
    context.font = `${bold ? "700 " : ""}${size}px ${family}`;
    return context.measureText(value).width;
  };
  while (fontSize > minFontSize && measure(text, fontSize) > maxWidth) {
    fontSize = Math.max(minFontSize, fontSize - 0.5 * scale);
  }
  if (measure(text, fontSize) > maxWidth) {
    let shortened = text;
    while (shortened && measure(`${shortened}...`, fontSize) > maxWidth) {
      shortened = shortened.slice(0, -1);
    }
    text = shortened === text ? shortened : `${shortened}...`;
  }
  return { fontSize, text, width: measure(text, fontSize), maxWidth };
}

const senderProviders = {
  google: {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
  },
  college: {
    host: "",
    port: 587,
    secure: false,
  },
  custom: {
    host: "",
    port: 587,
    secure: false,
  },
};

const defaultSenderEmail = "manifest2611@gmail.com";
const defaultEmailDraft = {
  subject: "Your certificate for {event}",
  message: "Hello {name},\n\nThank you for participating in {event}. Your certificate is attached.\nCertificate ID: {certificate_id}\nVerify it at {verify_url}.",
};

export default function EventPage() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [activeTab, setActiveTab] = useState("participants");
  const [attendees, setAttendees] = useState([]);
  const [mailAccounts, setMailAccounts] = useState([]);
  const [approvedCertificateTemplates, setApprovedCertificateTemplates] = useState([]);
  const [deleteMailAccountId, setDeleteMailAccountId] = useState("");
  const [environmentConfigured, setEnvironmentConfigured] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", rollNumber: "", teamName: "" });
  const [template, setTemplate] = useState({
    certificateHeading: "Certificate of Participation",
    certificateOrganization: "",
    certificateStyle: "classic",
    accentColor: "#b28a44",
    signatoryName: "",
    signatoryTitle: "",
  });
  const [templatePositions, setTemplatePositions] = useState({
    ...defaultTemplatePositions,
    participantRequirements: defaultParticipantRequirements,
    fieldSizes: defaultCertificateFieldSizes,
  });
  const [participantRequirementsDraft, setParticipantRequirementsDraft] = useState(defaultParticipantRequirements);
  const [selectedMailAccountId, setSelectedMailAccountId] = useState("");
  const [selectedCertificateTemplateId, setSelectedCertificateTemplateId] = useState("");
  const [mailForm, setMailForm] = useState({
    host: senderProviders.google.host,
    port: 587,
    secure: false,
    username: "",
    password: "",
    fromName: "Campus Certificate Desk",
    fromEmail: defaultSenderEmail,
  });
  const [mailProvider, setMailProvider] = useState("google");
  const [emailDraft, setEmailDraft] = useState(defaultEmailDraft);
  const [csvFile, setCsvFile] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [testEmailAddress, setTestEmailAddress] = useState(defaultSenderEmail);
  const [templateFile, setTemplateFile] = useState(null);
  const csvInputRef = useRef(null);
  const templateInputRef = useRef(null);
  const previewRef = useRef(null);
  const draggingPosition = useRef(null);
  const [submittedPreviewAspectRatio, setSubmittedPreviewAspectRatio] = useState(842 / 595);
  const [submittedPreviewPageWidth, setSubmittedPreviewPageWidth] = useState(842);
  const [submittedPreviewWidth, setSubmittedPreviewWidth] = useState(0);
  const [previewSample, setPreviewSample] = useState({
    name: "Aditi Verma",
    team: "Media Team",
    certificateId: "a21b04f4-4a46-41d9-b2e1-93b1a0d4c116",
  });
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  function chooseMailProvider(provider) {
    setMailProvider(provider);
    const defaults = senderProviders[provider];
    setMailForm((current) => ({
      ...current,
      host: defaults?.host || "",
      port: defaults?.port || 587,
      secure: defaults?.secure || false,
    }));
  }

  const loadEvent = useCallback(async ({ quiet = false } = {}) => {
    try {
      const [data, mailData, certificateTemplateData] = await Promise.all([
        api(`/api/events/${id}`),
        api("/api/mail-accounts"),
        api("/api/certificate-templates/approved"),
      ]);
      setEvent(data.event);
      setAttendees(data.attendees);
      setMailAccounts(mailData.accounts);
      setApprovedCertificateTemplates(certificateTemplateData.templates);
      setTestEmailAddress((current) => current || mailData.accounts[0]?.from_email || "");
      setEnvironmentConfigured(mailData.environmentConfigured);
      if (!quiet) {
        setEmailDraft({
          subject: data.event.email_subject || defaultEmailDraft.subject,
          message: data.event.email_body || defaultEmailDraft.message,
        });
        setSelectedMailAccountId(data.event.smtp_account_id ? String(data.event.smtp_account_id) : "");
        setSelectedCertificateTemplateId(
          data.event.certificate_template_id ? String(data.event.certificate_template_id) : "",
        );
        let positions = data.event.template_positions;
        if (typeof positions === "string") {
          try {
            positions = JSON.parse(positions);
          } catch {
            positions = null;
          }
        }
        const selectedTemplate = certificateTemplateData.templates.find(
          (item) => String(item.id) === String(data.event.certificate_template_id),
        );
        const legacyPdfDefaults = selectedTemplate?.file_type === "PDF" && (
          !positions || (
            positions.name?.x === defaultTemplatePositions.name.x &&
            positions.name?.y === defaultTemplatePositions.name.y &&
            positions.event?.x === defaultTemplatePositions.event.x &&
            positions.event?.y === defaultTemplatePositions.event.y &&
            positions.date?.x === defaultTemplatePositions.date.x &&
            positions.date?.y === defaultTemplatePositions.date.y &&
            positions.qr?.x === defaultTemplatePositions.qr.x &&
            positions.qr?.y === defaultTemplatePositions.qr.y &&
            positions.certificateId?.x === defaultTemplatePositions.certificateId.x &&
            positions.certificateId?.y === defaultTemplatePositions.certificateId.y
          )
        );
        if (legacyPdfDefaults) {
          positions = {
            ...submittedPdfPositions,
            participantRequirements: positions?.participantRequirements,
            fieldSizes: positions?.fieldSizes,
          };
        }
        setTemplatePositions({
          ...defaultTemplatePositions,
          ...(positions || {}),
          ...Object.fromEntries(Object.keys(defaultTemplatePositions)
            .filter((field) => field !== "visibility")
            .map((field) => [field, { ...defaultTemplatePositions[field], ...(positions?.[field] || {}) }])),
          visibility: { ...defaultTemplatePositions.visibility, ...(positions?.visibility || {}) },
          participantRequirements: {
            ...defaultParticipantRequirements,
            ...(positions?.participantRequirements || {}),
          },
          fieldSizes: {
            ...defaultCertificateFieldSizes,
            ...(positions?.fieldSizes || {}),
          },
        });
        setParticipantRequirementsDraft({
          ...defaultParticipantRequirements,
          ...(positions?.participantRequirements || {}),
        });
        setTemplate({
          certificateHeading: data.event.certificate_heading,
          certificateOrganization: data.event.certificate_organization,
          certificateStyle: data.event.certificate_style,
          accentColor: data.event.accent_color,
          signatoryName: data.event.signatory_name,
          signatoryTitle: data.event.signatory_title,
        });
        setError("");
      }
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => { loadEvent(); }, [loadEvent]);
  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || activeTab !== "template") return undefined;
    const measure = () => setSubmittedPreviewWidth(preview.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(preview);
    return () => observer.disconnect();
  }, [activeTab, selectedCertificateTemplateId]);
  useEffect(() => {
    if (!attendees.some((attendee) => ["pending", "sending"].includes(attendee.email_status))) {
      return undefined;
    }
    const timer = window.setInterval(() => loadEvent({ quiet: true }), 2500);
    return () => window.clearInterval(timer);
  }, [attendees, loadEvent]);

  async function addAttendee(submitEvent) {
    submitEvent.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/attendees`, { method: "POST", body: JSON.stringify(form) });
      setForm({ fullName: "", email: "", rollNumber: "", teamName: "" });
      await loadEvent();
      setNotice(`${form.fullName} was added to this event.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeAttendee(attendee) {
    const hasCertificate = Boolean(attendee.certificate_id);
    const message = hasCertificate
      ? `Remove ${attendee.full_name} from this event? This permanently removes their registration and linked certificate/verification record.`
      : `Remove ${attendee.full_name} from this event? This permanently removes their registration.`;
    if (!window.confirm(message)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/attendees/${attendee.id}`, { method: "DELETE" });
      await loadEvent();
      setNotice(`${attendee.full_name} was removed from this event.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function setAttendance(attendee) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(`/api/attendees/${attendee.id}/attendance`, {
        method: "PATCH",
        body: JSON.stringify({ attended: !attendee.attended_at }),
      });
      if (result.email?.pending) {
        setNotice(`Certificate issued for ${attendee.full_name}. Email is being sent in the background.`);
      }
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function previewCsv(submitEvent) {
    submitEvent.preventDefault();
    if (!csvFile) {
      setError("Choose a CSV or Excel file first.");
      return;
    }
    if (csvFile.size > 2 * 1024 * 1024) {
      setError("The participant file must be 2 MB or smaller.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    setImportResult(null);
    try {
      const upload = new FormData();
      upload.append("participants", csvFile);
      const preview = await api(`/api/events/${id}/attendees/import/preview`, {
        method: "POST",
        body: upload,
      });
      setImportPreview(preview);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmCsvImport() {
    if (!importPreview || !csvFile) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const upload = new FormData();
      upload.append("participants", csvFile);
      const result = await api(`/api/events/${id}/attendees/import`, {
        method: "POST",
        body: upload,
      });
      setImportResult(result);
      setImportPreview(null);
      setCsvFile(null);
      if (csvInputRef.current) csvInputRef.current.value = "";
      setNotice(`Imported ${result.imported} participants. ${result.duplicates} skipped as duplicates; ${result.invalid} invalid.`);
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function downloadRejectedRows(rows) {
    const header = ["full_name", "email", "roll_number", "team_name", "attended", "error_reason"];
    const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const content = [header, ...rows.map((row) => [
      row.full_name, row.email, row.roll_number, row.team_name, row.attended, row.reason,
    ])].map((line) => line.map(escape).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "rejected-participants.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function saveTemplate(submitEvent) {
    submitEvent.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/template`, {
        method: "PATCH",
        body: JSON.stringify({
          ...template,
          smtpAccountId: event.smtp_account_id ? Number(event.smtp_account_id) : null,
          certificateTemplateId: selectedCertificateTemplateId ? Number(selectedCertificateTemplateId) : null,
          templatePositions,
        }),
      });
      setNotice(selectedCertificateTemplateId
        ? "Approved PDF template assigned to this event."
        : "Certificate design saved.");
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveTemplatePositions() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/template`, {
        method: "PATCH",
        body: JSON.stringify({
          ...template,
          smtpAccountId: event.smtp_account_id ? Number(event.smtp_account_id) : null,
          certificateTemplateId: selectedCertificateTemplateId ? Number(selectedCertificateTemplateId) : null,
          templatePositions,
        }),
      });
      setNotice("Certificate field positions saved.");
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveParticipantRequirements() {
    const updatedPositions = {
      ...templatePositions,
      participantRequirements: participantRequirementsDraft,
    };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/template`, {
        method: "PATCH",
        body: JSON.stringify({
          ...template,
          smtpAccountId: event.smtp_account_id ? Number(event.smtp_account_id) : null,
          certificateTemplateId: selectedCertificateTemplateId ? Number(selectedCertificateTemplateId) : null,
          templatePositions: updatedPositions,
        }),
      });
      setTemplatePositions(updatedPositions);
      setNotice("Participant detail requirements saved for this event.");
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function assignCertificateTemplate(templateId) {
    const selectedTemplate = approvedCertificateTemplates.find((item) => String(item.id) === String(templateId));
    const positions = templateId
      ? selectedTemplate?.file_type === "PDF" ? submittedPdfPositions : defaultTemplatePositions
      : defaultTemplatePositions;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/template`, {
        method: "PATCH",
        body: JSON.stringify({
          ...template,
          smtpAccountId: event.smtp_account_id ? Number(event.smtp_account_id) : null,
          certificateTemplateId: templateId ? Number(templateId) : null,
          templatePositions: {
            ...positions,
            visibility: { ...defaultTemplatePositions.visibility },
            participantRequirements: templatePositions.participantRequirements || defaultParticipantRequirements,
            fieldSizes: templatePositions.fieldSizes || defaultCertificateFieldSizes,
          },
        }),
      });
      setSelectedCertificateTemplateId(templateId ? String(templateId) : "");
      setTemplatePositions({
        ...positions,
        visibility: { ...defaultTemplatePositions.visibility },
        participantRequirements: templatePositions.participantRequirements || defaultParticipantRequirements,
        fieldSizes: templatePositions.fieldSizes || defaultCertificateFieldSizes,
      });
      const selected = approvedCertificateTemplates.find((item) => String(item.id) === String(templateId));
      setNotice(selected
        ? `“${selected.display_name}” is now selected for ${event.title}.`
        : "The built-in or event image design is now selected.");
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveEventSender(submitEvent) {
    submitEvent.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/sender`, {
        method: "PATCH",
        body: JSON.stringify({
          smtpAccountId: selectedMailAccountId ? Number(selectedMailAccountId) : null,
        }),
      });
      setNotice("Email sender for this event has been saved.");
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveEmailDraft(submitEvent) {
    submitEvent.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await api(`/api/events/${id}/email-template`, {
        method: "PATCH",
        body: JSON.stringify(emailDraft),
      });
      setEmailDraft({ subject: saved.subject, message: saved.message });
      setNotice(`Certificate email message saved for ${event.title}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveMailAccount(submitEvent) {
    submitEvent.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api("/api/mail-accounts", {
        method: "POST",
        body: JSON.stringify({
          ...mailForm,
          password: mailProvider === "google" ? mailForm.password.replace(/\s+/g, "") : mailForm.password,
          name: mailForm.fromName || `Institution · ${mailForm.fromEmail}`,
          fromName: mailForm.fromName,
          username: mailProvider === "custom" ? mailForm.username : mailForm.fromEmail,
          port: Number(mailForm.port),
        }),
      });
      await api(`/api/events/${id}/sender`, {
        method: "PATCH",
        body: JSON.stringify({ smtpAccountId: Number(result.account.id) }),
      });
      setSelectedMailAccountId(String(result.account.id));
      setMailForm((current) => ({ ...current, password: "", fromEmail: current.fromEmail }));
      setTestEmailAddress(mailForm.fromEmail);
      await loadEvent();
      setNotice(
        `Institution sender ${result.account.from_email} connected and selected for this event.`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyMailAccount(account) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(`/api/mail-accounts/${account.id}/verify`, { method: "POST" });
      setNotice(`${result.sender} passed the SMTP connection test.`);
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendTestEmail(account) {
    if (!testEmailAddress) {
      setError("Enter an email address to receive the test message.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/mail-accounts/${account.id}/test`, {
        method: "POST",
        body: JSON.stringify({ recipient: testEmailAddress }),
      });
      setNotice(`Test email and PDF attachment sent to ${testEmailAddress}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteMailAccount(account) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/mail-accounts/${account.id}`, { method: "DELETE" });
      if (selectedMailAccountId === String(account.id)) {
        setSelectedMailAccountId("");
      }
      setDeleteMailAccountId("");
      setNotice(`“${account.name}” mail account deleted.`);
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function uploadTemplate(submitEvent) {
    submitEvent.preventDefault();
    if (!templateFile) {
      setError("Choose a PNG or JPEG design to upload.");
      return;
    }
    const body = new FormData();
    body.append("background", templateFile);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/template/background`, { method: "PUT", body });
      setTemplateFile(null);
      if (templateInputRef.current) {
        templateInputRef.current.value = "";
      }
      setNotice("Your certificate design is uploaded. Drag the labels on the preview to position the student details.");
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeUploadedTemplate() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/events/${id}/template/background`, { method: "DELETE" });
      setNotice("Uploaded design removed. The selected built-in certificate style will be used.");
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function moveTemplatePosition(event) {
    const field = draggingPosition.current;
    const preview = previewRef.current;
    if (!field || !preview) {
      return;
    }
    const bounds = preview.getBoundingClientRect();
    const x = Math.round(Math.min(100, Math.max(0, ((event.clientX - bounds.left) / bounds.width) * 100)));
    const y = Math.round(Math.min(100, Math.max(0, ((event.clientY - bounds.top) / bounds.height) * 100)));
    setTemplatePositions((positions) => ({ ...positions, [field]: { x, y } }));
  }

  async function resendCertificate(attendee) {
    if (attendee.email_status === "sent" &&
        !window.confirm(`Send another copy of this certificate to ${attendee.email}?`)) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/certificates/${attendee.certificate_id}/email`, {
        method: "POST",
        body: JSON.stringify({ manualSend: true }),
      });
      setNotice(`Certificate email queued for ${attendee.email}.`);
      await loadEvent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function retryFailedEmails(count) {
    const sampleAddressCount = attendees.filter((attendee) =>
      attendee.certificate_status === "active" &&
      attendee.attended_at &&
      attendee.email_status === "failed" &&
      attendee.email.toLowerCase().endsWith("@example.edu"),
    ).length;
    const sampleAddressWarning = sampleAddressCount > 0
      ? ` This includes ${sampleAddressCount} fictional @example.edu sample address${sampleAddressCount === 1 ? "" : "es"}; those are not real inboxes.`
      : "";
    if (!window.confirm(
      `Queue certificate email retries for ${count} participant${count === 1 ? "" : "s"} in this event? Check the recipient addresses before sending.${sampleAddressWarning}`,
    )) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(`/api/events/${id}/certificate-emails/retry-failed`, { method: "POST" });
      setNotice(result.queued
        ? `Queued ${result.queued} failed certificate email${result.queued === 1 ? "" : "s"} for retry.`
        : "There are no failed certificate emails to retry.");
      await loadEvent({ quiet: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!event && !error) {
    return <main className="screen-center"><p className="muted">Loading event...</p></main>;
  }

  if (!event) {
    return <main className="screen-center"><div className="login-card"><p className="error-message">{error}</p>
      <Link className="button button-primary" href="/">Back to events</Link></div></main>;
  }

  const attendedCount = attendees.filter((attendee) => attendee.attended_at).length;
  const certificateCount = attendees.filter((attendee) => attendee.certificate_status === "active").length;
  const participantRequirementsChanged = Object.keys(defaultParticipantRequirements).some((field) =>
    Boolean(participantRequirementsDraft[field]) !==
    Boolean(templatePositions.participantRequirements?.[field]),
  );
  const eligibleCertificateAttendees = attendees.filter((attendee) =>
    attendee.certificate_status === "active" && attendee.attended_at,
  );
  const failedEmailCount = eligibleCertificateAttendees.filter((attendee) => attendee.email_status === "failed").length;
  const eventSenderVerified = mailAccounts.some((account) =>
    String(account.id) === String(event.smtp_account_id) && account.verified,
  );
  const canSendEventEmails = environmentConfigured || eventSenderVerified;
  const displayDate = new Date(`${event.event_date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric", month: "long", year: "numeric",
  });
  const uploadedTemplateUrl = event.template_background
    ? `/api/events/${id}/template/background`
    : null;
  const selectedCertificateTemplate = approvedCertificateTemplates.find((item) =>
    String(item.id) === selectedCertificateTemplateId,
  );
  const isSelectedPdfTemplate = selectedCertificateTemplate?.file_type === "PDF";
  const activePositionLabels = selectedCertificateTemplate
    ? isSelectedPdfTemplate ? submittedPdfPositionLabels : positionLabels
    : positionLabels;
  const certificatePreviewUrl = selectedCertificateTemplate
    ? `/api/certificate-templates/${selectedCertificateTemplate.id}/preview`
    : null;
  const previewEventDate = new Date(`${event.event_date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const previewTextForField = {
    name: previewSample.name || "Participant name",
    team: previewSample.team,
    event: event.title,
    date: isSelectedPdfTemplate ? "" : `Held on ${previewEventDate}`,
    certificateId: isSelectedPdfTemplate ? previewSample.certificateId : `Certificate ID: ${previewSample.certificateId}`,
  };
  const certificateIdSize = Number(
    templatePositions.fieldSizes?.certificateId ?? defaultCertificateFieldSizes.certificateId,
  );
  const previewSizeForField = (field) => {
    const style = isSelectedPdfTemplate
      ? {
        name: [25, 9, 0.76, true],
        team: [16, 9, 0.42, true],
        certificateId: [certificateIdSize, Math.min(6, certificateIdSize), 0.45, false],
      }[field]
      : {
        name: [25, 7, 0.84, true],
        team: [16, 9, 0.84, true],
        event: [18, 7, 0.84, true],
        date: [11, 7, 0.84, false],
        certificateId: [certificateIdSize, Math.min(6, certificateIdSize), 0.84, false],
      }[field];
    if (!style || !submittedPreviewWidth) return { fontSize: 12, text: previewTextForField[field] || "" };
    return fitPreviewText(
      previewTextForField[field] || "",
      templatePositions[field] || defaultTemplatePositions[field],
      style[0],
      style[1],
      style[2],
      submittedPreviewWidth,
      submittedPreviewPageWidth,
      style[3],
    );
  };
  const previewTextFields = Object.keys(activePositionLabels).filter((field) =>
    field !== "qr" &&
    templatePositions.visibility?.[field] !== false &&
    (field !== "team" || previewSample.team),
  );
  const previewOverlappingFields = new Set();
  if (submittedPreviewWidth > 0) {
    const visibleFields = [
      ...previewTextFields,
      ...(activePositionLabels.qr && templatePositions.visibility?.qr !== false ? ["qr"] : []),
    ];
    const fieldRects = visibleFields.map((field) => {
      const position = templatePositions[field] || defaultTemplatePositions[field];
      const fitted = previewSizeForField(field);
      const qrWidth = isSelectedPdfTemplate
        ? 0.115 * Math.min(1, 1 / submittedPreviewAspectRatio)
        : 58 / submittedPreviewPageWidth;
      return {
        field,
        x: position.x,
        y: position.y,
        width: field === "qr" ? qrWidth : fitted.width / submittedPreviewWidth,
        height: field === "qr"
          ? qrWidth * submittedPreviewAspectRatio
          : (fitted.fontSize * 1.15) / (submittedPreviewWidth / submittedPreviewAspectRatio),
      };
    });
    for (let first = 0; first < fieldRects.length; first += 1) {
      for (let second = first + 1; second < fieldRects.length; second += 1) {
        const a = fieldRects[first];
        const b = fieldRects[second];
        if (Math.abs(a.x - b.x) < (a.width + b.width) * 50 &&
            Math.abs(a.y - b.y) < (a.height + b.height) * 50) {
          previewOverlappingFields.add(a.field);
          previewOverlappingFields.add(b.field);
        }
      }
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark small">C</span> Campus Certificate Desk</Link>
        <Link className="button button-quiet" href="/">← All events</Link>
      </header>
      <div className="dashboard-content">
        <div className="breadcrumbs"><Link href="/">Events</Link><span>/</span><span>{event.title}</span></div>
        <div className="event-hero">
          <div><p className="eyebrow">EVENT MANAGEMENT</p><h1>{event.title}</h1>
            <p className="muted">{displayDate}{event.description ? ` · ${event.description}` : ""}</p></div>
          <div className="hero-stats"><span><strong>{attendees.length}</strong> registered</span>
            <span><strong>{attendedCount}</strong> attended</span><span><strong>{certificateCount}</strong> certified</span></div>
        </div>
        <nav className="event-tabs" aria-label="Event management sections" role="tablist">
          {[
            { id: "participants", label: "Participants", detail: `${attendees.length} registered` },
            { id: "template", label: "Certificate template", detail: "Design & layout" },
            { id: "sending", label: "Email & sending", detail: `${attendees.filter((attendee) => attendee.certificate_status === "active").length} certificates` },
          ].map((tab) => <button key={tab.id} type="button" role="tab"
            id={`event-tab-${tab.id}`} aria-selected={activeTab === tab.id}
            aria-controls={`event-panel-${tab.id}`} className={`event-tab ${activeTab === tab.id ? "event-tab-active" : ""}`}
            onClick={() => setActiveTab(tab.id)}>
            <strong>{tab.label}</strong><span>{tab.detail}</span>
          </button>)}
        </nav>
        {error && <p className="error-message page-message" role="alert">{error}</p>}
        {notice && <p className="success-message page-message" role="status">{notice}</p>}
        {activeTab === "participants" && <div className="content-grid event-content-grid" id="event-panel-participants"
          role="tabpanel" aria-labelledby="event-tab-participants">
          <section className="panel">
            <div className="section-heading"><div><p className="eyebrow">PARTICIPANTS</p><h2>Attendance & certificates</h2></div>
              <span className="count-pill">{attendees.length}</span></div>
            {attendees.length === 0 ? <div className="empty-state compact"><h3>Ready for your first participant?</h3>
              <p className="muted">Add attendees using the form. Confirm attendance to issue their certificate.</p></div> :
              <div className="attendee-list">{attendees.map((attendee) => {
                const attended = Boolean(attendee.attended_at);
                const certified = attendee.certificate_status === "active";
                const emailStatus = attendee.email_status || "not_sent";
                return <article className="attendee-row" key={attendee.id}>
                  <div className={`avatar ${attended ? "avatar-checked" : ""}`}>{attendee.full_name.slice(0, 1).toUpperCase()}</div>
                  <div className="attendee-details"><strong>{attendee.full_name}</strong>
                    <span>{attendee.email}{attendee.roll_number ? ` · ${attendee.roll_number}` : ""}
                      {attendee.team_name ? ` · Team: ${attendee.team_name}` : ""}</span>
                    <div className="participant-statuses">
                      <span className={attended ? "email-sent" : ""}>{attended ? "Attended" : "Not attended"}</span>
                      <span>{attendee.certificate_generation_status === "generated" ? "Certificate generated" :
                        attendee.certificate_generation_status === "revoked" ? "Certificate revoked" : "No certificate"}</span>
                      <span className={emailStatus === "sent" ? "email-sent" : emailStatus === "failed" ? "email-failed" : ""}>
                        Email {!attendee.certificate_id ? "not queued" : emailStatus === "not_sent" ? "not sent" :
                          emailStatus === "sending" ? "pending" : emailStatus}
                      </span>
                    </div>
                  </div>
                  <div className="attendee-actions">
                    {certified && <>
                      <a className="download-link" href={`/api/certificates/${attendee.certificate_id}/pdf`}>Download PDF</a>
                      {attended && <button type="button" className={`button ${emailStatus === "sent" ? "button-outline" : "button-primary"}`}
                        disabled={busy || ["pending", "sending"].includes(emailStatus) || !canSendEventEmails}
                        onClick={() => resendCertificate(attendee)}>
                        {emailStatus === "pending" ? "Email queued" : emailStatus === "sending" ? "Sending..." :
                          emailStatus === "failed" ? "Retry email" : emailStatus === "sent" ? "Send again" : "Send certificate"}
                      </button>}
                    </>}
                    <button className={`button ${attended ? "button-success" : "button-outline"}`}
                      onClick={() => setAttendance(attendee)} disabled={busy}>
                      {attended ? "✓ Attended" : "Mark attended"}
                    </button>
                    {attendee.certificate_id && <Link className="verify-link" href={`/verify/${attendee.certificate_id}`} target="_blank">Verify ↗</Link>}
                    <button type="button" className="button button-delete" disabled={busy}
                      onClick={() => removeAttendee(attendee)}>Remove participant</button>
                  </div>
                  {certified && attendee.email_status === "failed" && attendee.email_error &&
                    <span className="email-status email-failed">{attendee.email_error}</span>}
                </article>;
              })}</div>}
          </section>
          <aside className="panel create-panel">
            <p className="eyebrow">REGISTRATION</p><h2>Add a participant</h2>
            <p className="muted small-copy">Add the participant details to your event roster.</p>
            <div className="participant-requirements">
              <p className="eyebrow">PARTICIPANT DETAIL REQUIREMENTS</p>
              <p className="muted small-copy">Choose which extra details students must provide for this event.</p>
              {[
                ["teamName", "Require team name"],
                ["rollNumber", "Require roll number"],
              ].map(([field, label]) => <label className="participant-requirement-toggle" key={field}>
                <input type="checkbox" checked={Boolean(participantRequirementsDraft[field])}
                  onChange={(changeEvent) => setParticipantRequirementsDraft((current) => ({
                    ...current,
                    [field]: changeEvent.target.checked,
                  }))} />
                <span>{label}</span>
              </label>)}
              <button type="button" className="button button-outline" disabled={busy || !participantRequirementsChanged}
                onClick={saveParticipantRequirements}>
                {busy ? "Saving..." : "Save required fields"}
              </button>
            </div>
            <form className="stack-form" onSubmit={addAttendee}>
              <label htmlFor="full-name">Full name</label>
              <input id="full-name" value={form.fullName} maxLength={160} required placeholder="Participant name"
                onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" value={form.email} maxLength={254} required placeholder="student@college.edu"
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <label htmlFor="roll-number">Roll number <span className="optional">
                {templatePositions.participantRequirements?.rollNumber ? "Required" : "Optional"}
              </span></label>
              <input id="roll-number" value={form.rollNumber} maxLength={80}
                required={Boolean(templatePositions.participantRequirements?.rollNumber)} placeholder="e.g. CS2026-014"
                onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} />
              <label htmlFor="team-name">Team name <span className="optional">
                {templatePositions.participantRequirements?.teamName ? "Required" : "Optional"}
              </span></label>
              <input id="team-name" value={form.teamName} maxLength={120}
                required={Boolean(templatePositions.participantRequirements?.teamName)} placeholder="e.g. Media Team"
                onChange={(e) => setForm({ ...form, teamName: e.target.value })} />
              <button className="button button-primary" disabled={busy}>{busy ? "Adding..." : "Add participant"} <span>+</span></button>
            </form>
            <div className="panel-divider" />
            <p className="eyebrow">BULK REGISTRATION</p><h2>Import participants</h2>
            <p className="muted small-copy">Upload one student list. Students are automatically added to this event.</p>
            <a className="download-link csv-template-link" href="/attendees-template.csv" download>Download the CSV template ↓</a>
            <p className="csv-example">full_name,email,roll_number,team_name,attended · Team {templatePositions.participantRequirements?.teamName ? "required" : "optional"} · Roll number {templatePositions.participantRequirements?.rollNumber ? "required" : "optional"}</p>
            <form className="stack-form" onSubmit={previewCsv}>
              <label htmlFor="csv-file">Participant CSV or Excel workbook</label>
              <input id="csv-file" type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                ref={csvInputRef} required
                onChange={(e) => { setCsvFile(e.target.files?.[0] || null); setImportPreview(null); setImportResult(null); }} />
              <button className="button button-primary bulk-import-button" disabled={busy}>
                {busy ? "Checking file..." : "Preview participants"}
                <span>↑</span>
              </button>
            </form>
            {importPreview && <div className="csv-preview">
              <div className="bulk-result">
                <strong>Review before importing</strong>
                <span>{importPreview.totalRows} rows · {importPreview.valid.length} ready · {importPreview.duplicates.length} duplicates · {importPreview.rejected.length} invalid</span>
                <small>Only rows marked attended=true receive a certificate and email. Others are added to the roster.</small>
              </div>
              <div className="csv-preview-table-wrap"><table className="csv-preview-table">
                <thead><tr><th>Row</th><th>Name</th><th>Email</th><th>Roll number</th><th>Team</th><th>Attendance</th><th>Result</th></tr></thead>
                <tbody>{[
                  ...importPreview.valid.map((row) => ({ ...row, result: "Ready" })),
                  ...importPreview.duplicates.map((row) => ({ ...row, result: row.reason })),
                  ...importPreview.rejected.map((row) => ({ ...row, result: row.reason })),
                ].sort((a, b) => a.rowNumber - b.rowNumber).map((row) =>
                  <tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.full_name || row.fullName}</td>
                    <td>{row.email}</td><td>{row.roll_number || row.rollNumber}</td>
                    <td>{row.team_name || row.teamName}</td><td>{String(row.attended)}</td><td>{row.result}</td></tr>)}</tbody>
              </table></div>
              <div className="csv-preview-actions">
                <button className="button button-primary" type="button" disabled={busy || importPreview.valid.length === 0}
                  onClick={confirmCsvImport}>{busy ? "Importing..." : `Confirm import ${importPreview.valid.length} participant(s)`}</button>
                {(importPreview.duplicates.length > 0 || importPreview.rejected.length > 0) &&
                  <button className="button button-quiet" type="button"
                    onClick={() => downloadRejectedRows([...importPreview.duplicates, ...importPreview.rejected])}>
                    Download skipped rows
                  </button>}
              </div>
            </div>}
            {importResult && <div className="bulk-result" role="status">
              <strong>Import complete</strong>
              <span>Total rows: {importResult.totalRows} · Imported: {importResult.imported} · Duplicates: {importResult.duplicates} · Invalid: {importResult.invalid}</span>
              <span>{importResult.certificatesIssued} certificates created · {importResult.certificatesQueued} certificate email(s) queued</span>
              {importResult.duplicates + importResult.invalid > 0 && <button className="text-button" type="button"
                onClick={() => downloadRejectedRows([...importResult.duplicateRows, ...importResult.rejected])}>
                Download skipped rows and reasons
              </button>}
            </div>}
          </aside>
        </div>}
        {activeTab === "template" && <section className="panel template-panel" id="event-panel-template"
          role="tabpanel" aria-labelledby="event-tab-template">
          <div className="section-heading"><div><p className="eyebrow">PERSONALIZE CERTIFICATES</p><h2>Certificate template</h2>
            <p className="muted template-intro">Choose an approved media-team design or configure a built-in or event image for this event.</p></div></div>
          <div className="template-library-picker">
            <div className="template-picker-heading">
              <div><h3>Choose a design for this event</h3>
                <p className="template-requirements">Select a card to assign it. You can change the design at any time.</p></div>
              <button className={`button ${!selectedCertificateTemplateId ? "button-success" : "button-outline"}`}
                type="button" disabled={busy || !selectedCertificateTemplateId}
                onClick={() => assignCertificateTemplate(null)}>
                {busy && !selectedCertificateTemplateId ? "Saving..." : "Use built-in / event image"}
              </button>
            </div>
            {approvedCertificateTemplates.length ? <div className="event-template-cards">
              {approvedCertificateTemplates.map((item) => {
                const isSelected = String(item.id) === selectedCertificateTemplateId;
                return <article className={`event-template-card ${isSelected ? "event-template-card-selected" : ""}`} key={item.id}>
                  <img className="event-template-thumbnail" src={`/api/certificate-templates/${item.id}/preview`}
                    alt={`${item.display_name} design preview`} />
                  <div className="event-template-card-copy">
                    <strong>{item.display_name}</strong>
                    <span>{item.file_type} · {item.category}{item.tags ? ` · ${item.tags}` : ""}</span>
                  </div>
                  <button className={`button ${isSelected ? "button-success" : "button-primary"}`}
                    type="button" disabled={busy || isSelected}
                    onClick={() => assignCertificateTemplate(item.id)}>
                    {isSelected ? "✓ Selected for event" : busy ? "Saving..." : "Use this template"}
                  </button>
                </article>;
              })}
            </div> : <div className="template-requirements template-assignment-empty">
              No approved submitted designs yet. <Link className="download-link" href="/admin/templates">Review submissions ↗</Link>
            </div>}
            {selectedCertificateTemplate && <p className="template-selected-note" role="status">
              Current event design: <strong>{selectedCertificateTemplate.display_name}</strong>. Drag the editable field layers below, hide any field you do not want, then save.
            </p>}
            {selectedCertificateTemplate && <div className="submitted-template-editor">
              <div className="submitted-template-editor-heading">
                <div>
                  <h3>Place certificate details</h3>
                  <p className="template-requirements">
                    Drag a field on the design to choose where it prints. The original background is not changed.
                  </p>
                </div>
                <button className="button button-outline" type="button" disabled={busy}
                  onClick={() => setTemplatePositions({
                    ...(isSelectedPdfTemplate ? submittedPdfPositions : defaultTemplatePositions),
                    visibility: { ...defaultTemplatePositions.visibility },
                    participantRequirements: templatePositions.participantRequirements || defaultParticipantRequirements,
                    fieldSizes: templatePositions.fieldSizes || defaultCertificateFieldSizes,
                  })}>
                  Reset positions
                </button>
              </div>
              <div className="submitted-template-editor-grid">
                <div className="submitted-template-preview-column">
                  <div className="template-requirements">Live preview · drag the certificate details to move them</div>
                  {previewOverlappingFields.size > 0 && <p className="template-overlap-warning" role="status">
                    Some visible details overlap: {[...previewOverlappingFields]
                      .map((field) => activePositionLabels[field]).join(", ")}. Move them apart before saving.
                  </p>}
                  <div className="submitted-template-preview uploaded-template-preview" ref={previewRef}
                    onPointerMove={moveTemplatePosition}
                    onPointerUp={() => { draggingPosition.current = null; }}
                    onPointerCancel={() => { draggingPosition.current = null; }}
                    style={{ aspectRatio: submittedPreviewAspectRatio }}>
                    <img src={certificatePreviewUrl} alt={`${selectedCertificateTemplate.display_name} design`}
                      onLoad={(imageEvent) => {
                        const { naturalWidth, naturalHeight } = imageEvent.currentTarget;
                        if (naturalWidth && naturalHeight) {
                          setSubmittedPreviewAspectRatio(isSelectedPdfTemplate ? naturalWidth / naturalHeight : 842 / 595);
                          setSubmittedPreviewPageWidth(isSelectedPdfTemplate ? naturalWidth / 1.6 : 842);
                        }
                      }} />
                    {isSelectedPdfTemplate && <span className="submitted-template-qr-cover"
                      aria-hidden="true" style={{ left: "90%", top: "84.5%" }} />}
                    {Object.entries(activePositionLabels).map(([field, label]) => {
                      const position = templatePositions[field] || defaultTemplatePositions[field];
                      const visible = templatePositions.visibility?.[field] !== false;
                      if (!visible || (field === "team" && !previewSample.team)) return null;
                      const layerStyle = {
                        left: `${position.x}%`,
                        top: `${position.y}%`,
                      };
                      if (field === "qr") {
                        const qrWidth = isSelectedPdfTemplate
                          ? 0.115 * Math.min(1, 1 / submittedPreviewAspectRatio) * 100
                          : (58 / submittedPreviewPageWidth) * 100;
                        return <button className={`preview-position preview-position-rendered preview-position-qr-code${previewOverlappingFields.has(field) ? " preview-position-overlap" : ""}`}
                          type="button" key={field} aria-label={`${label}, drag to reposition`}
                          onPointerDown={(pointerEvent) => {
                            pointerEvent.preventDefault();
                            draggingPosition.current = field;
                            pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
                          }}
                          onPointerUp={() => { draggingPosition.current = null; }}
                          style={{ ...layerStyle, width: `${qrWidth}%`, aspectRatio: "1" }}>
                          <svg viewBox="0 0 21 21" aria-hidden="true" shapeRendering="crispEdges">
                            {qrPreviewCells.flatMap((row, rowIndex) => [...row].map((cell, columnIndex) =>
                              cell === "1" ? <rect key={`${rowIndex}-${columnIndex}`}
                                x={columnIndex} y={rowIndex} width="1" height="1" /> : null))}
                          </svg>
                        </button>;
                      }
                      const fitted = previewSizeForField(field);
                      return <button className={`preview-position preview-position-rendered preview-position-${field}${previewOverlappingFields.has(field) ? " preview-position-overlap" : ""}`}
                        type="button" key={field}
                        aria-label={`${label}: ${position.x}% across and ${position.y}% down. Drag to reposition.`}
                        title={`${label} · X ${position.x}% · Y ${position.y}%`}
                        onPointerDown={(pointerEvent) => {
                          pointerEvent.preventDefault();
                          draggingPosition.current = field;
                          pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
                        }}
                        onPointerUp={() => { draggingPosition.current = null; }}
                        style={{
                          ...layerStyle,
                          fontSize: `${fitted.fontSize}px`,
                          maxWidth: `${fitted.maxWidth}px`,
                          color: field === "certificateId" && isSelectedPdfTemplate ? "#f2f5fa" : "#172b3b",
                        }}>
                        {fitted.text}
                      </button>;
                    })}
                  </div>
                </div>
                <div className="submitted-template-editor-controls">
                  <p className="eyebrow">PREVIEW EXAMPLE</p>
                  <p className="template-requirements">Try a longer name or another team to check the layout before issuing certificates.</p>
                  <label className="template-sample-field" htmlFor="preview-sample-name">Participant name</label>
                  <input id="preview-sample-name" value={previewSample.name} maxLength={160}
                    onChange={(e) => setPreviewSample({ ...previewSample, name: e.target.value })} />
                  <label className="template-sample-field" htmlFor="preview-sample-team">Team name</label>
                  <input id="preview-sample-team" value={previewSample.team} maxLength={120}
                    onChange={(e) => setPreviewSample({ ...previewSample, team: e.target.value })} />
                  <label className="template-sample-field" htmlFor="preview-sample-id">Certificate ID example</label>
                  <input id="preview-sample-id" value={previewSample.certificateId} maxLength={36}
                    onChange={(e) => setPreviewSample({ ...previewSample, certificateId: e.target.value })} />
                  <p className="eyebrow template-layer-heading">VISIBLE FIELD LAYERS</p>
                  <p className="template-requirements">These switches affect generated certificates, not the original artwork.</p>
                  {Object.entries(activePositionLabels).map(([field, label]) =>
                    <label className="template-field-toggle" key={field}>
                      <input type="checkbox" checked={templatePositions.visibility?.[field] !== false}
                        onChange={(changeEvent) => setTemplatePositions((positions) => ({
                          ...positions,
                          visibility: {
                            ...defaultTemplatePositions.visibility,
                            ...(positions.visibility || {}),
                            [field]: changeEvent.target.checked,
                          },
                        }))} />
                      <span>{label}</span>
                        <small>{`${Math.round(templatePositions[field]?.x ?? defaultTemplatePositions[field].x)}%, ${Math.round(templatePositions[field]?.y ?? defaultTemplatePositions[field].y)}%`}</small>
                    </label>
                  )}
                  <div className="template-size-control">
                    <div className="template-size-control-heading">
                      <label htmlFor="certificate-id-size">Certificate ID text size</label>
                      <output htmlFor="certificate-id-size">{certificateIdSize} pt</output>
                    </div>
                    <div className="template-size-control-input">
                      <button type="button" className="button button-quiet" aria-label="Decrease certificate ID size"
                        disabled={certificateIdSize <= 6}
                        onClick={() => setTemplatePositions((positions) => ({
                          ...positions,
                          fieldSizes: {
                            ...defaultCertificateFieldSizes,
                            ...(positions.fieldSizes || {}),
                            certificateId: Math.max(6, certificateIdSize - 1),
                          },
                        }))}>−</button>
                      <input id="certificate-id-size" type="range" min="6" max="16" step="0.5"
                        value={certificateIdSize}
                        onChange={(changeEvent) => setTemplatePositions((positions) => ({
                          ...positions,
                          fieldSizes: {
                            ...defaultCertificateFieldSizes,
                            ...(positions.fieldSizes || {}),
                            certificateId: Number(changeEvent.target.value),
                          },
                        }))} />
                      <button type="button" className="button button-quiet" aria-label="Increase certificate ID size"
                        disabled={certificateIdSize >= 16}
                        onClick={() => setTemplatePositions((positions) => ({
                          ...positions,
                          fieldSizes: {
                            ...defaultCertificateFieldSizes,
                            ...(positions.fieldSizes || {}),
                            certificateId: Math.min(16, certificateIdSize + 1),
                          },
                        }))}>+</button>
                    </div>
                    <small>Adjust the preview, then save the field layout.</small>
                  </div>
                  <details className="template-position-details">
                    <summary>Fine position controls</summary>
                    <div className="template-position-grid">
                      {Object.entries(activePositionLabels).map(([field, label]) => {
                        const position = templatePositions[field] || defaultTemplatePositions[field];
                        return <div className="template-position-row" key={field}>
                          <strong>{label}</strong>
                          <label>
                            X
                            <input type="number" min="0" max="100" step="0.5" value={position.x}
                              onChange={(changeEvent) => setTemplatePositions((positions) => ({
                                ...positions,
                                [field]: {
                                  ...defaultTemplatePositions[field],
                                  ...(positions[field] || {}),
                                  x: Math.min(100, Math.max(0, Number(changeEvent.target.value))),
                                },
                              }))} />
                          </label>
                          <label>
                            Y
                            <input type="number" min="0" max="100" step="0.5" value={position.y}
                              onChange={(changeEvent) => setTemplatePositions((positions) => ({
                                ...positions,
                                [field]: {
                                  ...defaultTemplatePositions[field],
                                  ...(positions[field] || {}),
                                  y: Math.min(100, Math.max(0, Number(changeEvent.target.value))),
                                },
                              }))} />
                          </label>
                        </div>;
                      })}
                    </div>
                  </details>
                  <button className="button button-primary" type="button" disabled={busy}
                    onClick={saveTemplatePositions}>
                    {busy ? "Saving..." : "Save field layout"} <span>✓</span>
                  </button>
                </div>
              </div>
            </div>}
          </div>
          {!selectedCertificateTemplateId && <>
          <div className="template-upload">
            <div className="upload-copy"><p className="eyebrow">YOUR OWN DESIGN</p><h3>Upload a ready-made certificate</h3>
              <p className="muted small-copy">Upload a landscape PNG or JPEG design. Leave clear spaces for the student name, event, date, verification QR, and certificate ID. Drag each preview label where you want it.</p>
              <p className="template-requirements">With a custom design uploaded, the design itself supplies the college logo, title, decoration, and signature; the app adds the participant details, verification QR, and unique ID.</p>
              <p className="template-requirements">Landscape · 1.2:1–2:1 aspect ratio · Up to 8 MB</p>
            </div>
            <form className="stack-form template-upload-form" onSubmit={uploadTemplate}>
              <label htmlFor="certificate-template-file">Your certificate design</label>
              <input id="certificate-template-file" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                ref={templateInputRef} required={!uploadedTemplateUrl}
                onChange={(e) => setTemplateFile(e.target.files?.[0] || null)} />
              <div className="upload-button-row">
                <button className="button button-outline" disabled={busy || !templateFile}>
                  {busy ? "Uploading..." : uploadedTemplateUrl ? "Replace uploaded design" : "Upload my design"} <span>↑</span>
                </button>
                {uploadedTemplateUrl && <button className="text-button delete-template-button" type="button"
                  disabled={busy} onClick={removeUploadedTemplate}>Remove design</button>}
              </div>
            </form>
          </div>
          <div className="template-editor">
            <form className="stack-form" onSubmit={saveTemplate}>
              <label htmlFor="template-style">Certificate style</label>
              <select id="template-style" value={template.certificateStyle}
                onChange={(e) => setTemplate({ ...template, certificateStyle: e.target.value })}>
                <option value="classic">Classic — double border</option>
                <option value="modern">Modern — color header</option>
                <option value="minimal">Minimal — clean and simple</option>
              </select>
              <label htmlFor="template-heading">Certificate heading</label>
              <input id="template-heading" value={template.certificateHeading} maxLength={120} required
                onChange={(e) => setTemplate({ ...template, certificateHeading: e.target.value })} />
              <label htmlFor="template-college">College / organization name</label>
              <input id="template-college" value={template.certificateOrganization} maxLength={160}
                onChange={(e) => setTemplate({ ...template, certificateOrganization: e.target.value })} />
              <label htmlFor="template-color">Accent color</label>
              <div className="color-control"><input id="template-color" type="color" value={template.accentColor}
                onChange={(e) => setTemplate({ ...template, accentColor: e.target.value })} /><span>{template.accentColor}</span></div>
              <label htmlFor="template-signatory">Signatory name <span className="optional">Optional</span></label>
              <input id="template-signatory" value={template.signatoryName} maxLength={120}
                onChange={(e) => setTemplate({ ...template, signatoryName: e.target.value })} />
              <label htmlFor="template-signatory-title">Signatory title <span className="optional">Optional</span></label>
              <input id="template-signatory-title" value={template.signatoryTitle} maxLength={120}
                onChange={(e) => setTemplate({ ...template, signatoryTitle: e.target.value })} />
              <button className="button button-primary" disabled={busy}>
                {busy ? "Saving..." : "Save certificate design"} <span>✓</span>
              </button>
            </form>
            {uploadedTemplateUrl ?
              <div className="uploaded-preview-column">
                <p className="template-requirements">Preview — drag a label to move it. Click “Save certificate design” to save its position.</p>
                <div className="uploaded-template-preview" ref={previewRef}
                  onPointerMove={moveTemplatePosition}
                  onPointerUp={() => { draggingPosition.current = null; }}
                  onPointerCancel={() => { draggingPosition.current = null; }}
                  style={{ backgroundImage: `url("${uploadedTemplateUrl}")` }}>
                  {Object.entries(positionLabels).map(([field, label]) => {
                    const position = templatePositions[field];
                    return <button className={`preview-position preview-position-${field}`} type="button" key={field}
                      aria-label={`${label} position: ${position.x}% across, ${position.y}% down. Drag to move.`}
                      onPointerDown={(pointerEvent) => {
                        pointerEvent.preventDefault();
                        draggingPosition.current = field;
                        pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
                      }}
                      onPointerUp={() => { draggingPosition.current = null; }}
                      style={{ left: `${position.x}%`, top: `${position.y}%` }}>
                      {label}
                    </button>;
                  })}
                </div>
              </div> :
              <div className={`template-preview preview-${template.certificateStyle}`} style={{ "--preview-accent": template.accentColor }}>
                <span className="preview-organization">{template.certificateOrganization || "YOUR COLLEGE / ORGANIZATION"}</span>
                <strong>{template.certificateHeading || "Certificate heading"}</strong>
                <span>This certificate is proudly presented to</span>
                <b className="preview-name">Student Name</b>
                <i />
                <span>for participating in <b>{event.title}</b></span>
                <span className="preview-signatory">{template.signatoryName || "Authorized Signatory"}
                  {template.signatoryTitle && <small>{template.signatoryTitle}</small>}</span>
                <span className="preview-id">Every issued certificate includes its own verification QR and unique ID.</span>
              </div>}
          </div>
          </>}
        </section>}
        {activeTab === "sending" && <div className="sending-tab" id="event-panel-sending"
          role="tabpanel" aria-labelledby="event-tab-sending">
        <section className="panel mail-accounts-panel">
          <div className="section-heading"><div><p className="eyebrow">INSTITUTION EMAIL</p><h2>Email sender settings</h2>
            <p className="muted template-intro">SMTP is tested before saving. Passwords are encrypted and never returned to the browser.</p></div></div>
          <form className="event-sender-select" onSubmit={saveEventSender}>
            <div className="mail-field">
              <label htmlFor="sender-account">Sender for this event</label>
              <select id="sender-account" value={selectedMailAccountId}
                onChange={(e) => setSelectedMailAccountId(e.target.value)}>
                <option value="">{environmentConfigured ? "Environment-configured institution email" : "Choose a verified sender"}</option>
                {mailAccounts.map((account) => <option value={account.id} key={account.id} disabled={!account.verified}>
                  {account.name} — {account.from_email}{account.verified ? "" : " (verify first)"}
                </option>)}
              </select>
            </div>
            <button className="button button-outline" disabled={busy || (!environmentConfigured && !selectedMailAccountId)}>
              {busy ? "Saving..." : "Save sender choice"}
            </button>
            {!environmentConfigured && !selectedMailAccountId &&
              <small>Add a sender below and verify it before issuing certificates by email.</small>}
          </form>
          {mailAccounts.length > 0 && <div className="mail-account-list">{mailAccounts.map((account) => <div className="mail-account-row" key={account.id}>
            <div className="mail-account-icon">✉</div><div className="mail-account-details"><strong>{account.name}</strong>
              <span>{account.from_name ? `${account.from_name} · ` : ""}{account.from_email}</span>
              <small>{account.host}:{account.port} · {account.secure ? "SSL/TLS" : "STARTTLS"}</small>
              <span className={account.verified ? "email-sent" : "email-failed"}>
                {account.verified ? "SMTP connection verified" : "Not verified — verify before sending"}
              </span></div>
            {!account.verified && <button type="button" className="button button-outline" disabled={busy}
              onClick={() => verifyMailAccount(account)}>Verify</button>}
            <button type="button" className="button button-quiet" disabled={busy || !account.verified || !testEmailAddress}
              onClick={() => sendTestEmail(account)}>Send test email</button>
            {deleteMailAccountId === String(account.id) ? <div className="delete-account-confirm" role="group"
              aria-label={`Confirm removal of ${account.name}`}>
              <span>Remove this sender?</span>
              <button type="button" className="button button-delete" disabled={busy}
                onClick={() => deleteMailAccount(account)}>{busy ? "Removing..." : "Confirm remove"}</button>
              <button type="button" className="button button-quiet" disabled={busy}
                onClick={() => setDeleteMailAccountId("")}>Cancel</button>
            </div> : <button type="button" className="button button-delete" disabled={busy || String(event.smtp_account_id) === String(account.id)}
              title={String(event.smtp_account_id) === String(account.id) ? "Choose another sender for this event before removing this account." : "Remove this sender account"}
              onClick={() => setDeleteMailAccountId(String(account.id))}>
              Remove
            </button>}
          </div>)}</div>}
          {environmentConfigured && <div className="mail-account-row">
            <div className="mail-account-icon">✉</div><div className="mail-account-details">
              <strong>Environment-configured sender</strong><span>Configured in the server environment; SMTP is checked when used</span>
            </div><span className="email-status">Configured</span>
          </div>}
          {mailAccounts.length > 0 && <div className="mail-field test-email-recipient">
            <label htmlFor="test-email-recipient">Send test message to</label>
            <input id="test-email-recipient" type="email" value={testEmailAddress} maxLength={254}
              placeholder="your-email@example.edu" onChange={(e) => setTestEmailAddress(e.target.value)} />
            <small>A sample PDF is attached so you can confirm attachment delivery.</small>
          </div>}
          <form className="mail-account-form" onSubmit={saveMailAccount}>
            <div className="mail-form-heading"><h3>Add and verify institution email</h3>
              <p className="muted small-copy">Choose a provider and enter the sender details. A successful SMTP login is required before the account is saved or marked verified.</p></div>
            <div className="mail-form-grid">
              <div className="mail-field"><label htmlFor="mail-provider">Step 1 · Email provider</label>
                <select id="mail-provider" value={mailProvider} onChange={(e) => chooseMailProvider(e.target.value)}>
                  <option value="college">College SMTP</option>
                  <option value="google">Gmail / Google Workspace</option>
                  <option value="custom">Custom SMTP</option>
                </select>
              </div>
              <div className="mail-field"><label htmlFor="mail-account-name">Step 2 · Sender name</label>
                <input id="mail-account-name" value={mailForm.fromName} maxLength={80} required
                  placeholder="College Events Office" onChange={(e) => setMailForm({ ...mailForm, fromName: e.target.value })} /></div>
              <div className="mail-field"><label htmlFor="mail-account-from">Sender email</label>
                <input id="mail-account-from" type="email" value={mailForm.fromEmail} maxLength={254} required
                  autoComplete="username" placeholder="events@college.edu" onChange={(e) => setMailForm({ ...mailForm, fromEmail: e.target.value })} /></div>
              {mailProvider !== "custom" && <div className="mail-field"><label htmlFor="mail-account-password">{mailProvider === "google" ? "Email App Password" : "Email password"}</label>
                <input id="mail-account-password" type="password" autoComplete="new-password" value={mailForm.password}
                  maxLength={512} required placeholder={mailProvider === "google" ? "Google App Password" : "Email account password"}
                  onChange={(e) => setMailForm({ ...mailForm, password: e.target.value })} /></div>}
            </div>
            {(mailProvider === "college" || mailProvider === "custom") && <details className="smtp-advanced" open>
              <summary>{mailProvider === "college" ? "College SMTP server settings" : "Advanced SMTP settings"}</summary>
              <p className="template-requirements">{mailProvider === "college"
                ? "Your college email administrator can provide the SMTP host. STARTTLS on port 587 is a common setting."
                : "Enter the server details provided by your email administrator."}</p>
              <div className="mail-form-grid">
                <div className="mail-field"><label htmlFor="mail-account-host">SMTP host</label>
                  <input id="mail-account-host" value={mailForm.host} maxLength={255} required placeholder="smtp.college.edu"
                    onChange={(e) => setMailForm({ ...mailForm, host: e.target.value })} /></div>
                <div className="mail-field"><label htmlFor="mail-account-port">SMTP port</label>
                  <input id="mail-account-port" type="number" min="1" max="65535" value={mailForm.port} required
                    onChange={(e) => {
                      const port = e.target.value;
                      setMailForm({ ...mailForm, port, secure: Number(port) === 465 });
                    }} /></div>
                {mailProvider === "custom" && <div className="mail-field"><label htmlFor="mail-account-username">SMTP username</label>
                  <input id="mail-account-username" value={mailForm.username} maxLength={254} required
                    placeholder="Usually the sender email address"
                    onChange={(e) => setMailForm({ ...mailForm, username: e.target.value })} /></div>}
                {mailProvider === "custom" && <div className="mail-field"><label htmlFor="mail-account-password">SMTP password</label>
                  <input id="mail-account-password" type="password" autoComplete="new-password" value={mailForm.password}
                    maxLength={512} required placeholder="SMTP account password"
                    onChange={(e) => setMailForm({ ...mailForm, password: e.target.value })} /></div>}
                <div className="mail-field"><label htmlFor="mail-account-security">Security mode</label>
                  <select id="mail-account-security" value={mailForm.secure ? "ssl" : "starttls"}
                    onChange={(e) => {
                      const secure = e.target.value === "ssl";
                      setMailForm({ ...mailForm, secure, port: secure ? 465 : 587 });
                    }}>
                    <option value="starttls">STARTTLS (port 587)</option><option value="ssl">SSL/TLS (port 465)</option>
                  </select></div>
              </div>
            </details>}
            <div className="mail-save-row"><p className="template-requirements">
              {mailProvider === "google"
                ? <>Use a Google App Password, not your normal password. Turn on 2-Step Verification, then <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">create an App Password</a>. Spaces are removed automatically. College Workspace admins may need to allow App Passwords and SMTP.</>
                : mailProvider === "college"
                  ? "Ask your college email administrator for the SMTP host and allowed security mode. Your connection is verified before it is saved."
                  : "Use the SMTP username and password provided by your email administrator. Port 587 uses STARTTLS; port 465 uses SSL/TLS."}
            </p>
              <button className="button button-primary" disabled={busy}>
                {busy ? "Verifying and saving..." : "Verify and save sender"} <span>✓</span>
              </button></div>
          </form>
          <p className="footer-note">Authentication failures usually mean the password is incorrect or SMTP access is disabled. Google requires an App Password. Connection timeouts often mean the host, port, or network access is incorrect.</p>
        </section>
        <section className="panel email-compose-panel">
          <div className="section-heading"><div><p className="eyebrow">EVENT EMAIL CONTENT</p><h2>Compose certificate email</h2>
            <p className="muted template-intro">This message is saved for this event only and used for automatic sends, retries, and resends. Each email still includes that participant’s certificate PDF.</p>
          </div></div>
          <form className="stack-form" onSubmit={saveEmailDraft}>
            <label htmlFor="certificate-email-subject">Email subject</label>
            <input id="certificate-email-subject" value={emailDraft.subject} maxLength={200} required
              onChange={(e) => setEmailDraft({ ...emailDraft, subject: e.target.value })} />
            <label htmlFor="certificate-email-message">Your email message</label>
            <textarea id="certificate-email-message" value={emailDraft.message} maxLength={10000} required rows={9}
              onChange={(e) => setEmailDraft({ ...emailDraft, message: e.target.value })} />
            <div className="email-template-help">
              <strong>Optional personalisation fields</strong>
              <span><code>{"{name}"}</code> recipient name</span>
              <span><code>{"{event}"}</code> event name</span>
              <span><code>{"{event_date}"}</code> event date</span>
              <span><code>{"{team}"}</code> team name</span>
              <span><code>{"{roll_number}"}</code> roll number</span>
              <span><code>{"{certificate_id}"}</code> certificate ID</span>
              <span><code>{"{verify_url}"}</code> verification link</span>
            </div>
            <button className="button button-primary" disabled={busy}>
              {busy ? "Saving..." : "Save email for this event"} <span>✓</span>
            </button>
          </form>
        </section>
        <section className="panel certificate-email-panel">
          <div className="section-heading"><div><p className="eyebrow">CERTIFICATE DELIVERY</p><h2>Send certificates</h2>
            <p className="muted template-intro">Only participants marked attended with an active certificate can receive email. Automatic delivery runs after certificate issue; use these buttons to send or resend manually.</p>
          </div><div className="delivery-heading-actions">
            <span className="count-pill">{eligibleCertificateAttendees.length}</span>
            {failedEmailCount > 0 && <button type="button" className="button button-outline"
              disabled={busy || (!environmentConfigured && !selectedMailAccountId)}
              title={!environmentConfigured && !selectedMailAccountId
                ? "Choose a verified sender account for this event first."
                : "Confirm to retry all currently failed deliveries in this event."}
              onClick={() => retryFailedEmails(failedEmailCount)}>
              {busy ? "Please wait…" : `Retry failed emails (${failedEmailCount})`}
            </button>}
          </div></div>
          {eligibleCertificateAttendees.length === 0
            ? <div className="empty-state compact"><h3>No certificates ready to email</h3>
              <p className="muted">Mark a participant attended in the Participants tab to generate their certificate.</p></div>
            : <div className="delivery-list">{eligibleCertificateAttendees.map((attendee) => {
              const status = attendee.email_status || "not_sent";
              const sending = status === "pending" || status === "sending";
              return <article className="delivery-row" key={attendee.id}>
                <div className="delivery-person">
                  <strong>{attendee.full_name}</strong>
                  <span>{attendee.email}{attendee.roll_number ? ` · ${attendee.roll_number}` : ""}</span>
                  <small className={status === "sent" ? "email-sent" : status === "failed" ? "email-failed" : ""}>
                    {status === "sending" ? "Sending…" : status === "pending" ? "Queued" :
                      status === "not_sent" ? "Not sent" : `Email ${status}`}
                    {status === "failed" && attendee.email_error ? ` · ${attendee.email_error}` : ""}
                  </small>
                </div>
                <div className="delivery-actions">
                  <a className="download-link" href={`/api/certificates/${attendee.certificate_id}/pdf`}>Download PDF</a>
                  <button className={`button ${status === "sent" ? "button-outline" : "button-primary"}`}
                    type="button" disabled={busy || sending || (!environmentConfigured && !selectedMailAccountId)}
                    onClick={() => resendCertificate(attendee)}>
                    {busy ? "Please wait…" : sending ? "Sending…" : status === "failed" ? "Retry email" :
                      status === "sent" ? "Send again" : "Send certificate"}
                  </button>
                </div>
              </article>;
            })}
          </div>}
        </section>
        <p className="footer-note">A unique certificate ID is created for every participant. Marking attendance issues and emails the certificate; unmarking attendance revokes it.</p>
        </div>}
      </div>
    </main>
  );
}
