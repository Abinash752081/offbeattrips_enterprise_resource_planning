import React, { useState } from "react";

const defaultTemplateA = {
  checkIn: "",
  checkOut: "",
  adults: 1,
  kidsCount: 0,
  kidsAges: "",
  rooms: 1,
  mealPlan: "",
  propertyName: "",
  guestName: "",
};

const defaultTemplateB = {
  checkIn: "",
  checkOut: "",
  rooms: 1,
  adults: 1,
  kidsCount: 0,
  kidsAges: "",
  mealPlan: "",
  destination: "",
};

export default function EmailForm() {
  const [recipient, setRecipient] = useState("");
  const [saveContact, setSaveContact] = useState(false);
  const [subject, setSubject] = useState("");
  const [template, setTemplate] = useState("A");
  const [dataA, setDataA] = useState(defaultTemplateA);
  const [dataB, setDataB] = useState(defaultTemplateB);
  const [status, setStatus] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      recipient,
      subject,
      template,
      templateData: template === "A" ? dataA : dataB,
      saveContact,
    };

    try {
      setStatus("Sending...");
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (res.ok) setStatus("Email sent successfully ✅");
      else setStatus(json?.message || "Something went wrong ❌");
    } catch {
      setStatus("Server error ❌");
    }
  };

  const inputClass =
    "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-1 focus:ring-teal-500 focus:border-teal-500";

  const labelClass = "block text-sm font-medium text-gray-700 mb-1";

  const renderTemplateA = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label className={labelClass}>Guest Name</label>
        <input
          className={inputClass}
          value={dataA.guestName}
          onChange={(e) =>
            setDataA({ ...dataA, guestName: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Property Name</label>
        <input
          className={inputClass}
          value={dataA.propertyName}
          onChange={(e) =>
            setDataA({ ...dataA, propertyName: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Check-in</label>
        <input
          type="date"
          className={inputClass}
          value={dataA.checkIn}
          onChange={(e) =>
            setDataA({ ...dataA, checkIn: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Check-out</label>
        <input
          type="date"
          className={inputClass}
          value={dataA.checkOut}
          onChange={(e) =>
            setDataA({ ...dataA, checkOut: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Adults</label>
        <input
          type="number"
          min="1"
          className={inputClass}
          value={dataA.adults}
          onChange={(e) =>
            setDataA({ ...dataA, adults: Number(e.target.value) })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Kids Count</label>
        <input
          type="number"
          min="0"
          className={inputClass}
          value={dataA.kidsCount}
          onChange={(e) =>
            setDataA({ ...dataA, kidsCount: Number(e.target.value) })
          }
        />
      </div>

      <div className="md:col-span-2">
        <label className={labelClass}>Kids Ages (comma separated)</label>
        <input
          className={inputClass}
          value={dataA.kidsAges}
          onChange={(e) =>
            setDataA({ ...dataA, kidsAges: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Rooms</label>
        <input
          type="number"
          min="1"
          className={inputClass}
          value={dataA.rooms}
          onChange={(e) =>
            setDataA({ ...dataA, rooms: Number(e.target.value) })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Meal Plan</label>
        <input
          className={inputClass}
          value={dataA.mealPlan}
          onChange={(e) =>
            setDataA({ ...dataA, mealPlan: e.target.value })
          }
        />
      </div>
    </div>
  );

  const renderTemplateB = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="md:col-span-2">
        <label className={labelClass}>Destination</label>
        <input
          className={inputClass}
          value={dataB.destination}
          onChange={(e) =>
            setDataB({ ...dataB, destination: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Check-in</label>
        <input
          type="date"
          className={inputClass}
          value={dataB.checkIn}
          onChange={(e) =>
            setDataB({ ...dataB, checkIn: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Check-out</label>
        <input
          type="date"
          className={inputClass}
          value={dataB.checkOut}
          onChange={(e) =>
            setDataB({ ...dataB, checkOut: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Rooms</label>
        <input
          type="number"
          min="1"
          className={inputClass}
          value={dataB.rooms}
          onChange={(e) =>
            setDataB({ ...dataB, rooms: Number(e.target.value) })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Adults</label>
        <input
          type="number"
          min="1"
          className={inputClass}
          value={dataB.adults}
          onChange={(e) =>
            setDataB({ ...dataB, adults: Number(e.target.value) })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Kids Count</label>
        <input
          type="number"
          min="0"
          className={inputClass}
          value={dataB.kidsCount}
          onChange={(e) =>
            setDataB({ ...dataB, kidsCount: Number(e.target.value) })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Kids Ages</label>
        <input
          className={inputClass}
          value={dataB.kidsAges}
          onChange={(e) =>
            setDataB({ ...dataB, kidsAges: e.target.value })
          }
        />
      </div>

      <div>
        <label className={labelClass}>Meal Plan</label>
        <input
          className={inputClass}
          value={dataB.mealPlan}
          onChange={(e) =>
            setDataB({ ...dataB, mealPlan: e.target.value })
          }
        />
      </div>
    </div>
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-5xl mx-auto bg-white border border-gray-200 rounded-xl shadow-sm p-6 space-y-6"
    >
      <h2 className="text-xl font-semibold text-gray-900">
        Compose Email
      </h2>

      <div>
        <label className={labelClass}>Recipient Email</label>
        <input
          type="email"
          required
          className={inputClass}
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
        />
      </div>

      <div>
        <label className={labelClass}>Subject</label>
        <input
          className={inputClass}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </div>

      <div>
        <label className={labelClass}>Template</label>
        <select
          className={inputClass}
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
        >
          <option value="A">Template A — Confirmation</option>
          <option value="B">Template B — Query</option>
        </select>
      </div>

      <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
        {template === "A" ? renderTemplateA() : renderTemplateB()}
      </div>

      <div className="flex justify-between items-center pt-4 border-t border-gray-200">
        <label className="text-sm text-gray-700 flex items-center">
          <input
            type="checkbox"
            className="mr-2"
            checked={saveContact}
            onChange={(e) => setSaveContact(e.target.checked)}
          />
          Save Contact
        </label>

        <button
          type="submit"
          className="px-6 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-md text-sm font-medium"
        >
          Send Email
        </button>
      </div>

      {status && (
        <div className="text-sm text-teal-600">{status}</div>
      )}
    </form>
  );
}