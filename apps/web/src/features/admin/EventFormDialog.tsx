import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { Button } from '../../components/Button.js';
import { Dialog } from '../../components/Dialog.js';
import { TextField } from '../../components/TextField.js';
import { useAuth } from '../auth/AuthContext.js';
import { ApiError } from '../../lib/api.js';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../../lib/datetime.js';
import { paiseToRupeeInput, parseRupeesToPaise } from '../../lib/money.js';
import type { EventDto } from '../../lib/types.js';
import { createEvent, updateEvent } from './api.js';

interface FormValues {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: string;
  seats: string;
}

type FieldErrors = Partial<Record<keyof FormValues | 'general', string>>;

export function EventFormDialog({
  mode,
  event,
  onClose,
}: {
  mode: 'create' | 'edit';
  event?: EventDto;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<FormValues>({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    startsAt: event ? toDateTimeLocalValue(event.startsAt) : '',
    price: event ? paiseToRupeeInput(event.pricePaise) : '',
    seats: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  const mutation = useMutation({
    mutationFn: (payload: {
      code: string;
      name: string;
      venue: string;
      category: string;
      startsAt: string;
      pricePaise: number;
      seatsAvailable?: number;
    }) => {
      if (mode === 'create') {
        return createEvent(
          { ...payload, seatsAvailable: payload.seatsAvailable ?? 0 },
          token,
        );
      }
      return updateEvent(
        event!.id,
        {
          code: payload.code,
          name: payload.name,
          venue: payload.venue,
          category: payload.category,
          startsAt: payload.startsAt,
          pricePaise: payload.pricePaise,
        },
        token,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      onClose();
    },
    onError: (caught) => {
      if (caught instanceof ApiError) {
        const fieldErrors: FieldErrors = {};
        for (const detail of caught.details) {
          if (!detail.field) continue;
          const field =
            detail.field === 'pricePaise'
              ? 'price'
              : detail.field === 'seatsAvailable'
                ? 'seats'
                : (detail.field as keyof FormValues);
          fieldErrors[field] = detail.message;
        }
        setErrors(
          Object.keys(fieldErrors).length > 0 ? fieldErrors : { general: caught.message },
        );
      } else {
        setErrors({ general: 'Something went wrong. Please try again.' });
      }
    },
  });

  function update(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const nextErrors: FieldErrors = {};
    const pricePaise = parseRupeesToPaise(values.price);
    if (pricePaise === null) nextErrors.price = 'Enter a valid rupee amount.';

    const startsAt = values.startsAt ? fromDateTimeLocalValue(values.startsAt) : '';
    if (!startsAt || Number.isNaN(Date.parse(startsAt))) {
      nextErrors.startsAt = 'Choose a valid date and time.';
    }

    const seatsAvailable = Number(values.seats);
    if (
      mode === 'create' &&
      (!/^\d+$/.test(values.seats) || !Number.isInteger(seatsAvailable))
    ) {
      nextErrors.seats = 'Enter a whole number of seats.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || pricePaise === null) return;

    mutation.mutate({
      code: values.code,
      name: values.name,
      venue: values.venue,
      category: values.category,
      startsAt,
      pricePaise,
      ...(mode === 'create' ? { seatsAvailable } : {}),
    });
  }

  return (
    <Dialog
      open
      title={mode === 'create' ? 'New event' : 'Edit event'}
      onClose={onClose}
      dismissible={!mutation.isPending}
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {errors.general ? (
          <div
            role="alert"
            className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
          >
            {errors.general}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Event code"
            value={values.code}
            onChange={(changeEvent) => update('code', changeEvent.target.value)}
            error={errors.code}
            hint="3-32 characters, stored uppercase."
            data-autofocus
          />
          <TextField
            label="Category"
            list="admin-category-suggestions"
            value={values.category}
            onChange={(changeEvent) => update('category', changeEvent.target.value)}
            error={errors.category}
            hint="A slug such as conference."
          />
          <datalist id="admin-category-suggestions">
            {['concert', 'conference', 'sports', 'theatre', 'workshop'].map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          <div className="sm:col-span-2">
            <TextField
              label="Name"
              value={values.name}
              onChange={(changeEvent) => update('name', changeEvent.target.value)}
              error={errors.name}
            />
          </div>
          <div className="sm:col-span-2">
            <TextField
              label="Venue"
              value={values.venue}
              onChange={(changeEvent) => update('venue', changeEvent.target.value)}
              error={errors.venue}
            />
          </div>
          <div className="sm:col-span-2">
            <TextField
              label="Date and time"
              type="datetime-local"
              value={values.startsAt}
              onChange={(changeEvent) => update('startsAt', changeEvent.target.value)}
              error={errors.startsAt}
              hint="Shown in your local timezone."
            />
          </div>
          <TextField
            label="Price (₹)"
            inputMode="decimal"
            value={values.price}
            onChange={(changeEvent) => update('price', changeEvent.target.value)}
            error={errors.price}
            hint="Stored as integer paise."
          />
          {mode === 'create' ? (
            <TextField
              label="Seats available"
              type="number"
              min={0}
              value={values.seats}
              onChange={(changeEvent) => update('seats', changeEvent.target.value)}
              error={errors.seats}
              hint="Initial capacity equals this value."
            />
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Keep editing
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Saving…'
              : mode === 'create'
                ? 'Create event'
                : 'Save changes'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
