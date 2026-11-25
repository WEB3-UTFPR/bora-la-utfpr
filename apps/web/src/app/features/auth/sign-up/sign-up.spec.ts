import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SignUp } from './sign-up';

describe('SignUp (Tarefa 3 — Validar preenchimento do cadastro)', () => {
  let fixture: ComponentFixture<SignUp>;
  let component: SignUp;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SignUp],
    }).compileComponents();

    fixture = TestBed.createComponent(SignUp);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('should render page identifying destination as "Criar conta"', () => {
    const heading = element.querySelector('h1');
    expect(heading).toBeTruthy();
    expect(heading?.textContent?.trim()).toBe('Criar conta');
  });

  describe('CA6 — Validação dos campos e envio impedido', () => {
    it('should initialize form as invalid and submit button disabled', () => {
      expect(component.form.valid).toBe(false);

      const submitButton = element.querySelector<HTMLButtonElement>('button[type="submit"]');
      expect(submitButton).toBeTruthy();
      expect(submitButton?.disabled).toBe(true);
    });

    it('should validate required fields when empty', () => {
      const { firstName, lastName, email, password, confirmPassword } = component.form.controls;

      expect(firstName.hasError('required')).toBe(true);
      expect(lastName.hasError('required')).toBe(true);
      expect(email.hasError('required')).toBe(true);
      expect(password.hasError('required')).toBe(true);
      expect(confirmPassword.hasError('required')).toBe(true);
    });

    it('should display error message when required field is touched and empty', () => {
      component.form.controls.firstName.markAsTouched();
      fixture.detectChanges();

      const errorMsg = element.querySelector('#firstName-error');
      expect(errorMsg).toBeTruthy();
      expect(errorMsg?.textContent?.trim()).toContain('O nome é obrigatório.');
    });

    it('should reject invalid email formats and show message', () => {
      const emailControl = component.form.controls.email;

      emailControl.setValue('email-invalido');
      emailControl.markAsTouched();
      fixture.detectChanges();

      expect(emailControl.hasError('email')).toBe(true);
      const errorMsg = element.querySelector('#email-error');
      expect(errorMsg?.textContent?.trim()).toContain('Informe um e-mail válido.');
    });

    it('should reject password with less than 8 characters and show message', () => {
      const passwordControl = component.form.controls.password;

      passwordControl.setValue('1234567');
      passwordControl.markAsTouched();
      fixture.detectChanges();

      expect(passwordControl.hasError('minlength')).toBe(true);
      const errorMsg = element.querySelector('#password-error');
      expect(errorMsg?.textContent?.trim()).toContain('A senha deve ter no mínimo 8 caracteres.');
    });

    it('should accept 8+ characters password with letters, numbers and symbols without extra rules', () => {
      const passwordControl = component.form.controls.password;

      passwordControl.setValue('abc!123#');
      expect(passwordControl.hasError('minlength')).toBe(false);
      expect(passwordControl.valid).toBe(true);
    });

    it('should reject mismatched confirmPassword and show message', () => {
      component.form.controls.password.setValue('senha12345');
      component.form.controls.confirmPassword.setValue('senhaDiferente');
      component.form.controls.confirmPassword.markAsTouched();
      fixture.detectChanges();

      expect(component.form.hasError('passwordMismatch')).toBe(true);
      const errorMsg = element.querySelector('#confirmPassword-error');
      expect(errorMsg?.textContent?.trim()).toContain('As senhas não conferem.');
    });

    it('should enable submit button when all fields are valid and passwords match', () => {
      component.form.setValue({
        firstName: 'Maria',
        lastName: 'Silva',
        email: 'maria.silva@exemplo.com',
        password: 'senhaSegura!123',
        confirmPassword: 'senhaSegura!123',
      });
      fixture.detectChanges();

      expect(component.form.valid).toBe(true);
      const submitButton = element.querySelector<HTMLButtonElement>('button[type="submit"]');
      expect(submitButton?.disabled).toBe(false);
    });

    it('should mark all controls as touched when trying to submit invalid form', () => {
      component.onSubmit();
      fixture.detectChanges();

      expect(component.form.controls.firstName.touched).toBe(true);
      expect(component.form.controls.lastName.touched).toBe(true);
      expect(element.querySelector('#firstName-error')).toBeTruthy();
      expect(element.querySelector('#lastName-error')).toBeTruthy();
    });
  });

  describe('CA8 — Abandono do fluxo antes do envio', () => {
    it('should discard form state on component destruction without side effects or emissions', () => {
      component.form.setValue({
        firstName: 'Carlos',
        lastName: 'Ferreira',
        email: 'carlos@exemplo.com',
        password: 'senhaValida123',
        confirmPassword: 'senhaValida123',
      });
      fixture.detectChanges();

      expect(() => fixture.destroy()).not.toThrow();
    });
  });
});
