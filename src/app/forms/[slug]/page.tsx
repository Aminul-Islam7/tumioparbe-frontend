'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Calendar, CheckCircle2, Loader2, MapPin, Send } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { BkashIcon } from '@/components/shared/bkash-icon';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { CardSkeleton } from '@/components/ui/skeleton';

interface FormField {
  id: string;
  fieldKey: string;
  label: string;
  labelBn: string | null;
  fieldType: string;
  isRequired: boolean;
  placeholder: string | null;
  options: Array<{ value: string; label: string }> | null;
}

interface FormDef {
  id: string;
  slug: string;
  title: string;
  titleBn: string | null;
  description: string | null;
  isPaid: boolean;
  feeAmount: string;
  eventDateTime: string | null;
  eventLocationOrLink: string | null;
}

export default function DynamicFormPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { locale } = useI18n();

  const [form, setForm] = useState<FormDef | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/forms/${slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setForm(d.form);
          setFields(d.fields ?? []);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/forms/${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          respondentName: name,
          respondentPhone: phone,
          respondentEmail: email,
          answers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Submission failed.');
        return;
      }
      if (data.bkashURL) {
        window.location.href = data.bkashURL;
        return;
      }
      if (data.ticketUrl) {
        router.push(data.ticketUrl);
        return;
      }
      setDone(true);
      toast.success('Registration submitted!');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-10">
        <CardSkeleton />
      </div>
    );
  }

  if (!form) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-12 text-center text-muted-foreground">
        Form not found or closed.
      </div>
    );
  }

  if (done) {
    return (
      <div className="container mx-auto max-w-lg px-4 py-12">
        <Card className="p-8 text-center space-y-3">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h2 className="text-2xl font-extrabold">Thank you!</h2>
          <p className="text-sm text-muted-foreground">Your response has been recorded.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10">
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {form.isPaid && Number(form.feeAmount) > 0 && (
              <Badge variant="warning">Fee: ৳{Number(form.feeAmount).toLocaleString()}</Badge>
            )}
            {form.eventDateTime && (
              <Badge variant="outline">
                <Calendar className="mr-1 h-3 w-3" />
                {new Date(form.eventDateTime).toLocaleString()}
              </Badge>
            )}
            {form.eventLocationOrLink && (
              <Badge variant="outline">
                <MapPin className="mr-1 h-3 w-3" /> {form.eventLocationOrLink}
              </Badge>
            )}
          </div>
          <CardTitle className="text-2xl font-extrabold">
            {locale === 'bn' && form.titleBn ? form.titleBn : form.title}
          </CardTitle>
          {form.description && <CardDescription>{form.description}</CardDescription>}
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Full Name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label>Phone Number *</Label>
                <Input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Email (Optional)</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            {fields.map((f) => {
              const lbl = locale === 'bn' && f.labelBn ? f.labelBn : f.label;
              if (f.fieldType === 'section_header') {
                return (
                  <h3 key={f.id} className="pt-2 text-base font-bold border-b border-border pb-1">
                    {lbl}
                  </h3>
                );
              }
              return (
                <div key={f.id} className="space-y-1">
                  <Label>
                    {lbl} {f.isRequired ? '*' : ''}
                  </Label>
                  {f.fieldType === 'long_text' ? (
                    <Textarea
                      value={answers[f.fieldKey] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [f.fieldKey]: e.target.value }))
                      }
                      placeholder={f.placeholder || ''}
                      required={f.isRequired}
                    />
                  ) : f.fieldType === 'select' && f.options ? (
                    <CustomSelect
                      value={answers[f.fieldKey] || ''}
                      onChange={(val) =>
                        setAnswers((prev) => ({ ...prev, [f.fieldKey]: val }))
                      }
                      placeholder="Select..."
                      required={f.isRequired}
                      options={f.options.map((opt) => ({
                        value: opt.value,
                        label: opt.label,
                      }))}
                    />
                  ) : (
                    <Input
                      type={
                        f.fieldType === 'number'
                          ? 'number'
                          : f.fieldType === 'date'
                            ? 'date'
                            : f.fieldType === 'email'
                              ? 'email'
                              : 'text'
                      }
                      value={answers[f.fieldKey] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [f.fieldKey]: e.target.value }))
                      }
                      placeholder={f.placeholder || ''}
                      required={f.isRequired}
                    />
                  )}
                </div>
              );
            })}

            <Button
              type="submit"
              className={
                form.isPaid && Number(form.feeAmount) > 0
                  ? 'w-full bg-[#E2136E] text-white shadow-md shadow-[#E2136E]/25 hover:bg-[#C61060]'
                  : 'w-full'
              }
              size="lg"
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : form.isPaid && Number(form.feeAmount) > 0 ? (
                <BkashIcon className="mr-2 h-5 w-5" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              {form.isPaid && Number(form.feeAmount) > 0
                ? `Proceed to bKash (৳${Number(form.feeAmount).toLocaleString()})`
                : 'Submit Registration'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
