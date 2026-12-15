import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Api } from '../../core/api';
import { Lookups } from '../../core/lookups';
import { Category, JOB_TYPES, JobDetail, LocationItem, MasterItem, PAYMENT_TYPES } from '../../core/models';
import { HumanPipe } from '../../shared/format';
import { applyServerErrors } from '../../shared/forms';
import { Notify } from '../../shared/notify';

const num = (v: number | null | undefined) => new FormControl<number | null>(v ?? null, { validators: [Validators.min(0)] });

@Component({
  selector: 'app-job-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatCheckboxModule, MatButtonModule, HumanPipe],
  templateUrl: './job-form.html',
})
export class JobForm implements OnInit {
  private readonly api = inject(Api);
  private readonly lookups = inject(Lookups);
  private readonly notify = inject(Notify);
  readonly job = input.required<JobDetail>();
  readonly saved = output<JobDetail>();
  readonly cancelled = output<void>();

  protected readonly jobTypes = JOB_TYPES;
  protected readonly paymentTypes = PAYMENT_TYPES;
  protected readonly categories = signal<Category[]>([]);
  protected readonly cities = signal<LocationItem[]>([]);
  protected readonly areas = signal<LocationItem[]>([]);
  protected readonly skills = signal<MasterItem[]>([]);
  protected readonly products = signal<MasterItem[]>([]);
  protected readonly education = signal<MasterItem[]>([]);
  protected readonly busy = signal(false);
  protected form!: ReturnType<JobForm['build']>;

  ngOnInit(): void {
    this.form = this.build(this.job());
    void this.loadLists();
    this.form.controls.city.valueChanges.subscribe((city) => {
      this.form.controls.area.setValue(null);
      void this.loadAreas(city);
    });
  }

  private build(j: JobDetail) {
    return new FormGroup({
      title: new FormControl(j.title, { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(100)] }),
      category: new FormControl(j.categoryId ?? '', { nonNullable: true, validators: [Validators.required] }),
      city: new FormControl(j.cityId ?? '', { nonNullable: true, validators: [Validators.required] }),
      area: new FormControl<string | null>(j.areaId),
      address: new FormControl(j.address ?? '', { nonNullable: true }),
      salary: new FormGroup({
        min: num(j.salary.min),
        max: num(j.salary.max),
        paymentType: new FormControl(j.salary.paymentType, { nonNullable: true }),
        negotiable: new FormControl(j.salary.negotiable, { nonNullable: true }),
      }),
      experience: new FormGroup({
        min: new FormControl<number | null>(j.experience?.min ?? 0),
        max: new FormControl<number | null>(j.experience?.max ?? null),
        fresherAllowed: new FormControl(j.experience?.fresherAllowed ?? false, { nonNullable: true }),
      }),
      education: new FormControl<string | null>(j.education),
      jobType: new FormControl(j.jobType, { nonNullable: true }),
      workFromHome: new FormControl(j.workFromHome, { nonNullable: true }),
      vacancies: new FormControl<number | null>(j.vacancies, { validators: [Validators.min(1), Validators.max(500)] }),
      skills: new FormControl<string[]>(j.skills, { nonNullable: true }),
      products: new FormControl<string[]>(j.products, { nonNullable: true }),
      description: new FormControl(j.description, { nonNullable: true, validators: [Validators.required, Validators.minLength(20), Validators.maxLength(5000)] }),
      contactNumber: new FormControl(j.contactNumber, { nonNullable: true, validators: [Validators.required] }),
      whatsappNumber: new FormControl(j.whatsappNumber ?? '', { nonNullable: true }),
      deadline: new FormControl(j.deadline ? j.deadline.slice(0, 10) : '', { nonNullable: true }),
    });
  }

  private async loadLists(): Promise<void> {
    try {
      const [categories, cities, skills, products, education] = await Promise.all([
        this.lookups.categories(),
        this.lookups.cities(),
        this.lookups.list('skill'),
        this.lookups.list('product'),
        this.lookups.list('education'),
      ]);
      this.categories.set(categories);
      this.cities.set(cities);
      this.skills.set(skills);
      this.products.set(products);
      this.education.set(education);
      if (this.form.controls.city.value) await this.loadAreas(this.form.controls.city.value);
    } catch (err) {
      this.notify.error(err);
    }
  }

  private async loadAreas(city: string): Promise<void> {
    this.areas.set(city ? await this.lookups.areasOf(city) : []);
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body = {
      ...v,
      area: v.area || null,
      address: v.address.trim() || null,
      education: v.education || null,
      vacancies: v.vacancies ?? 1,
      experience: { min: v.experience.min ?? 0, max: v.experience.max ?? null, fresherAllowed: v.experience.fresherAllowed },
      whatsappNumber: v.whatsappNumber.trim() || null,
      deadline: v.deadline || null,
    };
    this.busy.set(true);
    try {
      const job = await this.api.put<JobDetail>(`/admin/jobs/${this.job().id}`, body);
      this.notify.done('Job saved');
      this.saved.emit(job);
    } catch (err) {
      applyServerErrors(this.form, err);
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
